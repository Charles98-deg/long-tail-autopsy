---
name: Trending Autopsy
description: A dark, plain-spoken public record of what happens to Solana coins after they trend, with the final answer locked until 15 Dec 2026.
colors:
  night: "#070B14"
  panel: "#0F1728"
  panel-raised: "#151F36"
  hairline: "#26324D"
  rule: "#3A4A6B"
  edge: "#5E73A0"
  ink: "#F3F6FC"
  ink-soft: "#DCE5F6"
  muted: "#A9B6CF"
  link: "#7DD3FC"
  signal-cyan: "#22D3EE"
  signal-blue: "#3B82F6"
  amber: "#FBBF24"
  stale: "#3A2E0B"
typography:
  display:
    fontFamily: "Sora, system-ui, sans-serif"
    fontSize: "clamp(25px, 7.4vw, 36px)"
    fontWeight: 700
    lineHeight: 1.14
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Sora, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.25
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
rounded:
  control: "12px"
  card: "14px"
  pill: "999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "28px"
components:
  button-primary:
    backgroundColor: "{colors.signal-cyan}"
    textColor: "#04121F"
    rounded: "14px"
    height: "56px"
  button-secondary:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "44px"
  coin-card:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "12px 14px"
---

> **Superseded (11 Dec 2026):** this file records the earlier dark-navy look. The live design source is the root [`DESIGN.md`](../DESIGN.md) ("Solana gradient").

# Design System: Trending Autopsy

> **Layout, pages and wording are overridden by `docs/WEBSITE_BRIEF.md` (owner brief, 10 Dec 2026).** Where this file and the brief disagree on those, the brief wins: landing page plus tracker, coin, answer and how-it-works pages, a 1120 px container with a top menu on desktop, the bottom tab bar on phones only, and a purple-to-teal gradient (`#B07CFF` to `#2DD4BF` on text; solid `#8A3BF0` buttons; teal `#2DD4BF` marks). The colour tokens above predate it; the live values are in `site/style.css`. Data rules in this file still apply.


Superseded: the light "Manila folder / evidence file" direction (9 Dec 2026) is archived in `docs/design/archive/DESIGN-direction-a-light.md`. Why it changed: `docs/DECISIONS.md` items 24 and 25, `docs/design/clarity-notes.md`. Product rules still live in `docs/PRODUCT.md`, field names in `docs/CONTRACT.md`.

## Overview

**Creative North Star: "The Locked Ledger"** (my pick; the owner has not confirmed it)

A calm, dark page that says in plain words what it is, shows live proof that it is running, and refuses to give an answer before 15 Dec. Deep navy-black surfaces, bright off-white text, one cyan-to-blue accent used on a single button per screen. No trading screens, no tickers, no green and red percentages.

The visitor is usually a newsletter writer or a curious non-crypto reader on a phone. Every screen answers four questions before scrolling: what is this, why care, can I trust it, what do I tap. Words come from `docs/design/jargon-audit.md`; if a new word is needed, explain it in the "What do these words mean?" box.

**Key characteristics:**
- One plain headline and one sentence at the top of the home page (`docs/design/home-copy.md`).
- The lock badge is static text, never driven by data.
- Check-in dots are the product's one native motif: filled = done, hollow = not yet, crossed = missed.

## Colors

Dark, cool, and quiet. One accent.

- **Night** (#070B14): page background, with two faint radial washes (cyan top right, blue top left, 18 to 20% alpha) behind the hero only.
- **Panel / Panel raised** (#0F1728 / #151F36): cards, pills, the tab bar, chart plate.
- **Hairline / Rule** (#26324D / #3A4A6B): decoration only (card borders, dotted ledger leaders, step connector). Never the only edge of a control.
- **Edge** (#5E73A0): the border of every control (buttons, inputs, live pill, lock badge, step icons). 3.9:1 on Night, 3.6:1 on Panel.
- **Ink / Ink soft / Muted** (#F3F6FC / #DCE5F6 / #A9B6CF): text. 18:1, 14:1 and 8.8:1 on Panel.
- **Signal cyan to blue** (#22D3EE to #3B82F6): the primary button fill, filled dots, the live mark, icon strokes. Button label #04121F is 10.5:1 on cyan and 5.1:1 on blue.
- **Link** (#7DD3FC): links and focus rings.
- **Amber** (#FBBF24): missed check-ins only.

**The One Accent Rule.** Cyan-to-blue appears as a fill on at most one button per viewport (the hero button and the second button are never on screen together at 360 px). Detector note: its `dark-glow` warning on that button is accepted on purpose (owner's brief: one glowing accent).

**The Never Alone Rule.** Status is never colour alone: every status has words and a shape.

## Typography

**Display and headings:** Sora (self-hosted `site/fonts/sora-latin.woff2`, 25 KB, variable weight, `font-display: swap`; CSP `font-src 'self'`).
**Body:** the system sans stack. One web font only.

- **Display** (700, `clamp(25px, 7.4vw, 36px)`, 1.14, -0.02em): the home headline and page titles.
- **Headline** (700, 20px, 1.25): section titles. 17px for step titles, 21px for the example coin's name.
- **Body** (400, 16px, 1.5): paragraphs; the hero sentence is 17px.
- **Label** (600, 13px): badges, meta lines, counts. Smallest text on the site is 12px (credit link and chart labels, which render at 12 to 13px on a phone).
- Numbers use tabular figures; long lines are capped (`.meta` 40rem).

## Layout

A single column, 44rem maximum, 16px side padding. Phone first: everything is checked at 360 px, then 1280 px. Order on the home page: live pill, headline, sentence, lock badge, main button, method link, "How it works" (three steps), one example coin, the main button again, the coin list, the words box. A sticky bottom tab bar (Coins / Answer / How it works) stays on every size. Tap targets are at least 44 x 44 px; the 12px "Powered by CoinGecko" link has a 44px hit area through padding. Motion is limited to a short rise on the hero and dot fill-ins, and is off under `prefers-reduced-motion`.

## Elevation & Depth

Tonal layering: Night, then Panel, then Panel raised, separated by hairlines. The only shadow is the primary button's soft offset glow (`0 10px 28px -6px rgba(34,211,238,.45)`). Nothing else glows.

## Shapes

Rounded rectangles: 12px controls, 14px cards and the main button, full pills for the live indicator and badges. Dots are 18px circles with a 2px border; the missed dot carries a drawn amber cross (CSS gradients, no glyph).

## Components

- **Primary button** ("See all coins we're tracking"): gradient fill, Sora 17px/700, 56px high, full width on phones, 22rem minimum width on desktop. Scrolls to the coin list and moves focus to its heading.
- **Secondary button / copy button:** Panel fill, Edge border, 44px high.
- **Live pill:** Panel, Edge border, a 9px cyan dot, `LIVE · watching N coins · next check in N min`. Hollow dot and "NOT LIVE" when the heartbeat is stale.
- **Lock badge:** padlock icon in cyan stroke, static text, date on one line.
- **Step list:** 44px icon tiles (eye, bars, clock; 2px strokes, drawn SVG), joined by a 2px connector.
- **Example coin card:** Panel, hairline border; coin name, dollar chart (dots only, no connecting line, scale from $0), six-cell grid of raw dollar readings, a caption stating the fixed pick rule. Dollar readings only, never a comparison or an outcome word.
- **Coin card:** name (Sora 18px), money at start, one meta line, six dots, counts.
- **Badges:** Watching (solid cyan border), Missed check-in, Shown, not counted, Not tracked (dashed border).
- **Words box:** a `details` element, one per page; 48px summary.
- **Footer:** timestamp, the "not trading advice" line, the required "Statuses and results are computed by Trending Autopsy from CoinGecko data. They are not CoinGecko fields." line, "Data powered by" with the unmodified CoinGecko API logo on a white plate, and the GeckoTerminal line. "Powered by CoinGecko" also sits in the header on every page.

## Do's and Don'ts

**Do**
- Use the words in `docs/design/jargon-audit.md`; add new terms to the words box.
- Show raw dollar readings only until 15 Dec; keep the lock badge static.
- Check every change at 360 px with axe, and compute contrast.

**Don't**
- Don't compare one coin's reading with another's, or with its own start, anywhere on the site.
- Don't add gradient text, eyebrow labels above headings, side-stripe borders, emoji or glyph icons.
- Don't add a second web font, or a second accent colour.
- Don't touch the collector, data, contract or frozen method for design reasons.

## Fixed content (from the contract, not design)

Field names and meanings: `docs/CONTRACT.md`. Design never renames, reorders away or hides a contract field, and never adds a number the contract does not provide.
