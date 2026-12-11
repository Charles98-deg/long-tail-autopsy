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
| `color-glass` | `rgba(11, 10, 26, 0.78)` | Sticky header and phone tab bar, with a 14px blur |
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
| `gradient-brand` (`#C4A1FF` to `#8FB8FF` to `#5EEAD4`) | The headline's key words, the primary button, countdown and big figures, read check-in dots |
| `gradient-line` | Hairline borders of the hero, the answer band, selected chips, hovered coin cards, and the footer rule |
| `gradient-glow` | Soft purple and teal light inside the hero and answer band |
| `gradient-page` | One faint purple glow at the top of every page |

The gradient is brand light only. It is never used to mean gain or loss, and no status depends on colour alone. Text on the gradient button is `color-accent-ink` (9.2:1 or more at every stop). Gradient text falls back to plain text in forced-colours mode.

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

- Corners: small controls `10px`; buttons and fields `14px`; cards `20px`; feature panels `28px`; pills `999px`.
- Elevation: cards use `shadow-card` (a faint top highlight and a soft indigo shadow). The primary button uses `shadow-glow`, a purple glow, and `shadow-glow-strong` on hover. Hovered coin cards take the glow and a gradient hairline.
- Primary buttons use the brand gradient, dark ink text, `14px` corners and `52px` height. Secondary buttons use a surface fill, the strong line and primary text, at least `44px` high.
- A visible 2px accent focus ring with a 4px offset.

### Motion

- Durations: `140ms` press, `180ms` hover and state changes, `260ms` page and content entrance, `900ms` per loading-ring turn.
- Page changes: the new page rises 8px and fades in. Coin cards in the tracker follow in a short stagger (30ms apart, first nine only).
- Hover (fine pointers only): the primary button and coin cards lift 2px; press scales to 0.98.
- Loading: a ring in teal and lilac turns.
- Use the `ease-out` token for entrances and `ease` for hover. Animate only `transform`, `opacity`, colour and shadow.
- Under `prefers-reduced-motion: reduce`: no movement, no stagger, no lift, no turning ring; pages only fade.
- Never animate chart bars or numbers while a reader is looking at data.

## Responsive surfaces

- Apply this system to the landing, tracker, coin, answer, and how-it-works pages, including the header, back bar, mobile tab bar, cards, data tables, charts, and buttons.
- On phones, keep the bottom tab bar and ensure the data tables and charts fit or scroll within their own region without widening the page. Keep Back and Home available on every page after landing.
- At desktop widths, show the top menu including Home and use the available width for legible tables and charts.
- Check the layout at `375px` and `1280px` viewport widths.

## Product invariants

Visual changes must not alter route behavior, data, calculations, scoring, study rules, or copy that communicates the study's results. Keep the Back and Home destinations on this site. Preserve CoinGecko attribution on every page.
