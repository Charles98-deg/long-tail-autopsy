# Trending Autopsy — Orbit Data Desk

## Purpose and visual direction

Build a dark, restrained analytics interface for readers who need to scan Solana pool activity, charts, and study rules. The visual reference is Aura's Orbit Dashboard: compact information panels, quiet borders, legible charts, and a clear navigation rail. Keep the site's plain-language copy and existing information architecture. Do not add trading advice, fabricated metrics, scoring, or new data.

## Shared design tokens

These values are the only source for colors, type, spacing, corner radii, shadows, buttons, and motion. Define them once in `site/tokens.css` as CSS custom properties and use those properties throughout the site.

### Color

| Token | Value | Use |
| --- | --- | --- |
| `color-canvas` | `#080A0F` | Page background |
| `color-surface` | `#12151B` | Cards, header, bottom tabs |
| `color-surface-raised` | `#1A2029` | Inputs, chart plates, selected surfaces |
| `color-surface-overlay` | `#222A35` | Hover and active surfaces |
| `color-line` | `#2A323D` | Dividers and card borders |
| `color-line-strong` | `#3A4654` | Control borders |
| `color-text` | `#F1F5F7` | Primary text |
| `color-text-soft` | `#C4CED6` | Secondary text |
| `color-text-muted` | `#94A1AE` | Metadata, axes, supporting labels |
| `color-accent` | `#32D5C6` | Primary action, active navigation, chart emphasis |
| `color-accent-strong` | `#19B9AB` | Pressed action and focus details |
| `color-accent-ink` | `#071211` | Text on accent fills |
| `color-chart-secondary` | `#6D94E8` | Secondary chart series only |
| `color-warning` | `#F2B84B` | Missed check-in state with its label and icon |
| `color-danger` | `#E27A7A` | Request failures with explicit text |
| `color-overlay-dim` | `rgba(0, 0, 0, 0.56)` | Scrims |

Never use color as the only status cue. Avoid green/red performance conventions and do not imply an outcome the study has not computed.

### Typography

- Display and section headings: locally hosted Sora, weight 600–700.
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

- Small controls: `8px` radius; buttons and fields: `12px`; cards: `16px`; large feature panels: `24px`; pills: `999px`.
- Use a subtle panel shadow `0 16px 36px rgba(0, 0, 0, 0.22)` only where it separates a floating surface. Ordinary cards use borders and tonal surfaces without shadows.
- Primary buttons use the accent fill, dark accent text, `12px` corners, and `52px` height. Secondary buttons use a surface fill, strong line, and primary text, with a minimum `44px` height.
- Provide a visible 2px accent focus ring with a 2px offset.

### Motion

- Use CSS transitions for hover, press, active navigation, and data loading affordances.
- Durations: `140ms` for press feedback, `180ms` for hover/state changes, `240ms` for page/content entrance, and `900ms` per loading-indicator turn.
- Use the `ease-out` token for entrances and the `ease` token for hover changes. Animate only `transform` and `opacity` for movement.
- Gate hover movement to fine pointers. Under `prefers-reduced-motion: reduce`, remove movement and retain only immediate state changes or short opacity transitions.
- Do not animate chart marks or numbers while a reader is inspecting data.

## Responsive surfaces

- Apply this system to the landing, tracker, coin, answer, and how-it-works pages, including the header, back bar, mobile tab bar, cards, data tables, charts, and buttons.
- On phones, keep the bottom tab bar and ensure the data tables and charts fit or scroll within their own region without widening the page. Keep Back and Home available on every page after landing.
- At desktop widths, show the top menu including Home and use the available width for legible tables and charts.
- Check the layout at `375px` and `1280px` viewport widths.

## Product invariants

Visual changes must not alter route behavior, data, calculations, scoring, study rules, or copy that communicates the study's results. Keep the Back and Home destinations on this site. Preserve CoinGecko attribution on every page.
