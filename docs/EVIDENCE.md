# EVIDENCE: live board v0 (2 Dec 2026)

What was checked, by whom, and what is still open. Figures here are derived aggregates; no raw Coingecko responses are stored in the repo.

## Snapshot
One sweep, Solana trending pools, `duration=24h`, 2 pages (20 each), 40 pools. Response `Date` header 2026-12-02 21:34:09 UTC. Both stored response files match their SHA-256 (page 1 `102429ca…`, page 2 `81bb2624…`). Status labels shown: "Snapshot only" (owner decision, 2 Dec: until S exists no pool is "Tracking") and "Not in study" (age over 48 h or liquidity 0 or missing, from t0 data, per PRODUCT.md rule 2). Result: 10 Snapshot only, 30 Not in study (all 30 older than 48 h).

## Check 1: site against the raw API (verified by Claude Code, 2 Dec)
Ranks 1, 10, 20, 30, 40: liquidity and 24h volume on the site equal the stored response exactly, as strings and as 14-digit decimals; ages recomputed from `pool_created_at` and the snapshot time match.

## Check 2: site against GeckoTerminal (done by another Claude session and relayed by the owner; not reproduced by this one)
Relayed by the owner, read from GeckoTerminal about 22:27 UTC (about 53 minutes after the snapshot): all 5 pools within tolerance. Liquidity -8.2% to +1.9%, 24h volume -0.3% to +1.4%, ages consistent. Claude Code's own headless attempt at these pages timed out and returned nothing.
**Limit of this check:** GeckoTerminal shares Coingecko's backend, so this is a pipeline check (did our collection and display preserve the numbers), not an independent confirmation that the numbers are true. The tolerance (liquidity ±10%, volume ±15% within an hour) was proposed by Claude Code and is not pre-registered.

## Check 3: API access with this key (HTTP status only, 1 call each, 2 Dec about 22:46 UTC)
- `/networks/solana/trending_pools` (the sweep): 200.
- `/networks/solana/pools/multi/{address}`: 200.
- `/pools/megafilter`: first call **400**, second call **200** (about 23:25 UTC, owner-approved retry). The 400 came from my wrong parameter names (`reserve_usd_min`, `volume_24h_usd_desc`, taken from the docs guide page). The 200 used the reference page's names (`reserve_in_usd_min`, `h24_volume_usd_desc`, with `networks=solana`). The earlier 400 was wrong names, not the plan: the endpoint works with this key, whose plan label reads "Other". The docs guide page and reference page disagree on these names; the reference page is the one that works.
- `/key`: credits BEFORE the sweep, 142 used of 500,000. Credits AFTER: **not yet entered.** The owner ran `check_key` after the probes, but its output did not reach Claude Code, so no figure is recorded here. Calls made with this key since the BEFORE reading: 2 sweep pages, 1 `pools/multi`, 2 megafilter (one 400, one 200), so about 146 used if every call counted (unverified).

## Check 4: browser and accessibility (verified by Claude Code, Chrome via Playwright)
360x800, 375x812, 768x1024, 1280x800: no sideways scroll, no console errors, no failed requests, axe (WCAG 2.2 A/AA tags) 0 violations. Keyboard pass: 42 stops, all with a visible outline, all targets at least 44 px. First load 38.7 KB, JS 6.6 KB. axe left `color-contrast` undecided at 768 and 1280 px; token contrast computed by hand is 5.4:1 or better.

## Not verified
- **Lighthouse mobile performance (target 90): not verified.** Measured 69 to 88 over about 12 runs on a loaded machine (a blank page scored 86 to 88 in the same conditions), so the result is machine-bound. Plan: PageSpeed Insights on the deployed Vercel URL. Lighthouse accessibility, best practices and SEO read 100 (local runs).
- `reserve_in_usd` meaning on PumpSwap and Meteora DAMM v2.
- Whether any listed pool is "created after S" or a burn-in pool (needs the full collector).
