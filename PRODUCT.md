# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are Solana newsletter writers and researchers who need to inspect what happened to pools that entered CoinGecko's trending list and cite a result with its method. Secondary users are traders curious about liquidity after trending.

## Product Purpose

Trending Autopsy is a public, citable record of liquidity in Solana pools after they trend. It shows the live list, tracked pools and their check-ins, the study answer when released, and the method behind it. On the first screen, visitors should be able both to find a pool to inspect and to understand the study and its result.

## Positioning

The product's claim is grounded in a pre-registered comparison of trending pools with matched pools that did not trend, with a checkable method and data provenance. It presents measured facts, not trading advice or a risk score.

## Operating Context

Visitors may arrive on a phone from a shared coin link or enter through the landing page. The core surfaces are landing, tracker, coin detail, answer, and how it works. Visitors need to move among these pages and inspect raw liquidity readings and check-in status.

## Capabilities and Constraints

- The site reads stored, derived public data and does not call CoinGecko from the browser. One exception (11 Dec, DECISIONS 29): each coin page reads that coin's own website and social links from GeckoTerminal's free, keyless public API, so it does not depend on the hackathon key.
- Design changes must preserve page routes, navigation behavior, displayed data, calculations, scoring, study rules, and existing product copy.
- Keep Back and Home on every page after the landing page; keep the mobile bottom tab bar.
- Do not fabricate data or label pools as safe, scams, rugs, or dead.
- Show Powered by CoinGecko on every page.

## Brand Commitments

Keep the Trending Autopsy name and plain, factual voice. The owner chose the "Solana gradient" look on 11 Dec 2026; root `DESIGN.md` is the design source.

## Evidence on Hand

The site code and derived-data contracts are in `site/` and `docs/CONTRACT.md`. Product scope and study constraints are documented in `docs/PRODUCT.md` and `docs/METHODOLOGY.md`. No illustrative or fabricated values may be introduced as real data.

## Product Principles

- Preserve the study's integrity and data provenance.
- Help visitors inspect a pool and understand the study without hiding either job.
- Keep conclusions distinct from raw readings and avoid advice.
- Make navigation and data readable on phones and desktops.

## Accessibility & Inclusion

Support keyboard navigation, visible focus, reduced motion, legible text, and touch targets of at least 44px. Do not use color alone to communicate a status.
