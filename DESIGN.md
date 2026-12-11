# Trending Autopsy — Solana Gradient

## Purpose and visual direction

A dark, sharp, data-first analytics site for Solana traders, lit by the Solana purple-to-teal gradient. The night is a deep indigo, not pure black; panels are a shade lighter with soft corners; the gradient is light that marks the brand and the one action that matters on each screen. Numbers stay big, flat and plain. Chosen by the owner on 11 Dec 2026 over "polish Orbit Data Desk" and "trading terminal". Keep the site's plain-language copy and page structure. Do not add trading advice, fabricated metrics, scoring, or new data.

## Shared design tokens

These values are the only source for colors, gradients, type, spacing, corner radii, shadows, buttons, and motion. They are defined once in `site/tokens.css` as CSS custom properties and used throughout `site/style.css`.

### Color

| Token | Value | Use |
| --- | --- | --- |
| `color-canvas` | `#0B0A1A` | Page background (deep indigo night) |
| `color-surface` | `#14122B` | Cards, panels |
| `color-surface-raised` | `#1C1939` | Inputs, chart tracks, hover and selected surfaces |
| `color-surface-overlay` | `#262249` | Pressed surfaces |
| `color-chrome` | `#0E0C21` | Sticky header and phone tab bar (opaque, no blur) |
| `color-line` | `#2D2953` | Dividers and card borders |
| `color-line-strong` | `#6E66AD` | Control borders (3.3:1 or more on every surface) |
| `color-text` | `#F5F3FF` | Primary text |
| `color-text-soft` | `#D3CEF0` | Secondary text |
| `color-text-muted` | `#A8A2CC` | Metadata, axes, supporting labels (6.2:1 or more) |
| `color-accent` | `#C4A1FF` | Links, focus ring, chart bars, active navigation |
| `color-accent-strong` | `#A97BFF` | Pressed details |
| `color-accent-ink` | `#0B0A1A` | Text on the gradient button |
| `color-purple` | `#9945FF` | Solana purple: logo mark, glows |
| `color-teal` | `#5EEAD4` | Teal end of the gradient: live mark, icons |
| `color-warning` | `#F6C25B` | Missed check-in, always with its label and mark |
| `color-danger` | `#F49595` | Request failures, always with explicit text |

### Gradients

| Token | Use |
| --- | --- |
| `gradient-brand` (`#C4A1FF` to `#8FB8FF` to `#5EEAD4`) | Filled (done) check-in dots only. Never on text: words take a solid colour |
| `gradient-cta` (`#CDB0FF` to `#BB94FF`) | The primary button only |
| `gradient-line` | Hairline borders of the hero, the answer band, selected chips, hovered coin cards, and the footer rule |
| `gradient-glow` | Soft purple and teal light inside the hero and answer band |
| `gradient-page` | One faint purple glow at the top of every page |

The gradient is brand light only. It is never used to mean gain or loss, and no status depends on colour alone. Text on the primary button is `color-accent-ink` (9 to 1 or more). No text is filled with a gradient (Impeccable bans it); emphasis comes from the solid lilac accent, weight or size.

### Typography

- Display and section headings: locally hosted Sora, weight 600–700 (the only web font).
- Body and controls: system sans stack (`system-ui`, `-apple-system`, `Segoe UI`, `sans-serif`).
- Numeric values: system monospace stack with tabular numerals. Do not download another font.
- Type scale: `12px`, `13px`, `14px`, `16px`, `18px`, `20px`, `24px`, `32px`, `40px`, and `clamp(44px, 4.5vw, 56px)` for the landing headline. Keep long sentence headlines within this cap.
- Line heights: body `1.5`, compact labels `1.3`, headings `1.2`, and display `1.08`.
- Tracking uses `-0.03em` for display, normal tracking for body/data, and `0.045em` for uppercase labels.
- Keep all attribution text at least `12px`.

### Spacing

Use a 4px base scale: `0`, `4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`, `40px`, `48px`, `64px`, `80px`.

Responsive layout breaks at `768px` (`48rem`) for tablet and `1024px` (`64rem`) for desktop. Those media-query values stay literal because CSS custom properties are not supported in media-query conditions.

- Phone page gutters: `16px`; desktop page gutters: `24px`.
- Main content max width: `1120px`.
- Keep long reading copy to `36rem` wide; shorter coin and answer reading surfaces may use the `48rem` reading width.
- Card padding: `16px` on phones and `24px` on desktop.
- Keep data rows compact but readable, with at least `12px` vertical padding.
- Interactive targets are at least `44px` high and wide.

### Shape, elevation, and controls

- Corners: small controls `10px`; buttons and fields `14px`; cards and feature panels `16px` (Impeccable caps card corners at 12 to 16px); pills `999px`.
- Elevation: declared once, as a 1px border on a lighter surface. No drop shadows under bordered panels, no outer glows and no background blur, per the Impeccable craft floor and the VectorLab colour and anti-slop rules.
- Icons: one drawn SVG set on a 24px grid with one stroke (eye, bars, clock, lock, chevron, arrows, opens-elsewhere). No text characters such as arrows or chevrons stand in for icons.
- The three how-it-works steps on the landing page are a list divided by hairlines, not three identical boxed cards.
- Primary buttons use `gradient-cta`, a single-hue lilac (no rainbow on buttons), dark ink text, `14px` corners and `52px` height. Secondary buttons use a surface fill, the strong line and primary text, at least `44px` high.
- A visible 2px accent focus ring with a 4px offset.

### Motion

- Durations: `150ms` press, `200ms` hover and state changes, `300ms` page and content entrance (VectorLab motion tokens). One documented exception: the loading ring turns once per `900ms`, and skeleton bars pulse on the same beat; both stop as soon as data arrives.
- Page changes: the new page rises 8px and fades in. Tracker rows fade in.
- Hover (fine pointers only): the primary button lifts 2px; table rows take the raised surface and their chevron turns lilac; press scales to 0.98.
- Ease-out on entrances, ease on state changes. Movement uses only `transform` and `opacity`.
- Under `prefers-reduced-motion: reduce`: no movement, no lift, no pulse, no turning ring; pages only fade.
- Never animate chart bars or numbers while a reader is looking at data.

## Tracker: List / Index pattern

The tracker is the product's main screen and follows the VectorLab List / Index pattern:

- Heading and one sentence; a toolbar with a visibly labelled Search (`/` focuses it) and one Show filter (All / Counted).
- A table in a visible frame (surface, hairline rows): Coin, Joined, At start, Latest, Check-ins, Comparisons, Group, and a chevron. The coin name is lilac and the whole row is one link to the coin page.
- Newest first by default. Pagination always shows, 20 coins a page, with readable disabled buttons.
- Loading shows skeleton rows inside the frame; no coins yet and no matches both stay inside the frame, each with a heading, a sentence and an action (Read how it works / Clear search and filter).
- Phones (under 768px): each row stacks inside the same frame as a two-column block with small labels; the chevron sits top right. No page-level sideways scroll.
- Start and latest are raw dollar readings side by side. Nothing computes or colours a change.

## Responsive surfaces

- Apply this system to the landing, tracker, coin, answer, and how-it-works pages, including the header, back bar, mobile tab bar, cards, data tables, charts, and buttons.
- On phones, keep the bottom tab bar and ensure the data tables and charts fit or scroll within their own region without widening the page. Keep Back and Home available on every page after landing.
- At desktop widths, show the top menu including Home and use the available width for legible tables and charts.
- Check the layout at `375px` and `1280px` viewport widths.

## Product invariants

Visual changes must not alter route behavior, data, calculations, scoring, study rules, or copy that communicates the study's results. Keep the Back and Home destinations on this site. Preserve CoinGecko attribution on every page.
