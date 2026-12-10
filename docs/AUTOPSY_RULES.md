# Autopsy rules (version `autopsy-rules-v1`)

Written 10 Dec 2026, before any autopsy data was pulled for a study coin. Tagged `autopsy-rules`. The timestamp of that tag is the proof that these rules came first.

## What this is, and is not
- A **display feature** added after the analysis freeze (tag `analysis-freeze`, 8 Dec). It explains how each coin lost (or kept) its money and who was paid. It is **exploratory**. It is not part of the pre-registered test and changes no threshold, cohort, definition, collector call or score.
- It runs **once, on 15 Dec, after the count is finished and the answer is published**. Nothing from it is public until the owner switches a server-side flag on (see `docs/AUTOPSY_RUNBOOK.md`).
- Words are neutral: "wallet 7xKp…3fQ removed $31,200". The panel never says creator, scammer or rug. Wallets are named only by a shortened address. At most 3 Solscan links per coin; no raw trade lists.
- Response shapes were read from the CoinGecko API documentation only (OpenAPI spec and reference pages, 10 Dec). **No live call has been made yet.** The first live call is the 15 Dec run, plus the single shape check on a pool that is not in the study (runbook step 0). Until then every shape is "documented, not verified" and the parser must fail closed (a changed shape gives UNKNOWN `schema_drift`, never a guess).

## Raw material (per coin, window time zero −24 h to time zero +72 h)
Time zero `t0` is the study's own `t0` for the coin (for a comparison coin, the `t0` of the trending coin it was matched to).

| Endpoint | Used for | Notes from the docs |
|---|---|---|
| `/onchain/networks/solana/pools/{pool}/liquidity_events` | every add and remove | PumpSwap and Meteora DAMM v2 only; other exchanges answer 400, recorded as `not_supported`; `per_page` up to 50; cursor paging; no time filter, so page until events are older than `t0 − 24 h` |
| `/onchain/networks/solana/pools/{pool}/trades/range` | every trade | `from` and `to` required, window at most 30 days; `per_page` up to 300; cursor paging; anomalous trades excluded (default); capped at 400 pages per coin, then flagged `capped` |
| `/onchain/networks/solana/tokens/{token}/top_traders?traders=10` | who got paid | default sort is realized profit, descending; Beta; lifetime figures, not windowed |
| `/onchain/networks/solana/tokens/{token}/top_holders?holders=10` | holder concentration | Beta; a snapshot at fetch time (15 Dec), not at `t0` |
| `/onchain/networks/solana/tokens/{token}/holders_chart?days=7` | holder count over time | Beta; all points for the last 7 days |

Beta data (top traders, top holders, holders chart) is **supporting evidence only**. It can add flags and display lines; it never decides a category by itself except the "sold into trending" line, which is shown only when its own conditions below are met.

## Definitions (all USD, for pool `P`, window `W = (t0, t0 + 72 h]`)
- `S` = the study's `L(t0)` for the pool (`l0`). `E` = the study's `L` at the 72 h check (state `read`). These two come from the study's own stored readings, not from the autopsy fetch.
- `R` = sum of `volume_in_usd` over `remove` events in `W`. `A` = same for `add` events in `W`.
- `V_buy`, `V_sell` = sum of `volume_in_usd` over buy and sell trades in `W` (token = base, anomalous excluded). `N = V_buy − V_sell`.
- `k` = quote-token price drift = (quote token USD price at the last trade in `W`) ÷ (same at the first trade in `W`). The quote token is whichever side of a trade is not the pool's base token. If either price is missing, `k = 1` and flag `no_quote_price`.
- `D = S − E` (the drop in dollars, only when positive). `f = D / S`.
- `r = max(0, R − A) / D` (share of the drop explained by net removals). `s = max(0, −2N) / D` (share explained by net selling). Either can exceed 1 when other effects push the other way.

## (a) Cause-of-death categories, measured entry → 72 h
Apply in this order; the first match wins.

1. **UNKNOWN** `no_start_reading` if `S` is missing or ≤ 0. **UNKNOWN** `no_end_reading` if the 72 h check is not `read` or has no figure.
2. **SURVIVED** if `E ≥ 0.80 × S` (a drop of 20% or less, or a rise). This needs only the study's own readings, so it holds even when the exchange is unsupported. It describes the outcome, not a cause.
3. **UNKNOWN** `not_supported` if the exchange is not PumpSwap or Meteora DAMM v2. **UNKNOWN** `events_missing` if liquidity events could not be read. **UNKNOWN** `schema_drift` if a response did not have the documented shape. **UNKNOWN** `capped_events` if the event fetch hit its cap.
4. **FADED** if `E > 0.50 × S` (a drop of more than 20% but less than 50%) and `r < 0.25` (no big removals).
5. **UNKNOWN** `trades_missing` or `capped_trades` if trades could not be read completely (the 400-page cap was hit).
6. **UNKNOWN** `no_add_up` if the money table (b) does not add up.
7. **PULLED** if `r ≥ 0.60` and `s < 0.60`. **SOLD OFF** if `s ≥ 0.60` and `r < 0.60`. **MIXED** if `r ≥ 0.25` and `s ≥ 0.25` (this includes both ≥ 0.60).
8. **UNKNOWN** `unexplained` for anything left (for example `r` = 0.40 and `s` = 0.10).

Display words: PULLED = "Liquidity removed", SOLD OFF = "Sold down", MIXED = "Removed and sold", FADED = "Faded", SURVIVED = "Held up", UNKNOWN = "Not enough data" (with the reason). The codes above are the stored values.

## (b) "Money in, money out"
Predicted end money: `E_pred = (S + A − R + 2N) × k`.

- **Removals and adds** come from the liquidity-events endpoint (`volume_in_usd`, the combined USD value of both tokens in the event).
- **The buying and selling effect is `2N`**, measured from the trades alone, not as a leftover. Reasoning: on a constant-product pool the pool is worth about `2 × quote reserve × quote price`; a net buy of `v` dollars adds `v` to the quote side, so it adds about `2v` to the pool's value, and a net sell removes about `2v`. This is a first-order approximation: it ignores price impact within one trade and the fees that stay in the pool (bounded by fee rate × volume, on the order of 0.25% of volume). Meteora DAMM v2 is not strictly constant-product; its gap is simply reported.
- `gap = (E_pred − E) / S`, shown as a percent. **The table adds up when `|gap| ≤ 15%`.** The 15% is fixed here, before data, and is not tuned.
- Both `E_pred` and `E` use the study's pool-liquidity definition; the autopsy never replaces a study reading.

## (c) "Sold into trending?"
- **Top profit-taking wallets:** the up to 10 traders returned by `top_traders` (sorted by realized profit, descending) whose `realized_pnl_usd` is above 0.
- **Measure:** `B` = their sells (USD) in `[t0 − 24 h, t0)`; `F` = their sells in `[t0, t0 + 24 h]`, from the coin's trades (a trade belongs to a wallet by `tx_from_address`, the signer of the transaction; bots and routers can sign for others, which is a stated limit). `after_share = F / (F + B)`.
- **Shown only when** at least 3 of those wallets have a sell in the 48 h and `F + B ≥ $1,000`, and the trade fetch was not capped. Otherwise `null` with the reason `too_few_sells` or `capped_trades`.
- **Label:** `after_share ≥ 0.70` "mostly after", `≤ 0.30` "mostly before", otherwise "similar".
- **Comparison coins** use the study's own `t0` of the pair they were matched to.
- **Wallet overlap:** a "remover" is the signer of a remove event of at least $500 in `W`. Flags: a remover is among the top-10 holders, or among the top-10 profit-takers (as of the 15 Dec fetch).
- **Holders:** `top10_holder_pct` is the sum of the top-10 holders' `percentage` (15 Dec snapshot). `holder_change_pct` is the change in holder count from the last chart point at or before `t0` to the last at or before `t0 + 72 h`; `null` with flag `beta_missing` if the chart does not reach `t0`.

## (d) Anything that cannot be measured
Unsupported exchange, a capped fetch, a changed response shape, Beta data missing, or a missing study reading gives **UNKNOWN** (or `null` for a single measure) with a stored reason. Never a guess, never an imputed value. Flags stored per coin: `not_supported`, `capped`, `beta_missing`, `no_quote_price`, `schema_drift`.

## What the panel shows (once revealed)
Three plain lines (the label, the money table in words, and the wallet or selling line), a small money-in/money-out bar, and: "Computed by Trending Autopsy from CoinGecko data. Not CoinGecko fields." Up to 3 cited events per coin: the three largest by USD among removals (any wallet) and sells by the top-10 profit-takers, each at least $500. The Answer page shows a table of coins per category, trending vs comparison, labelled "Exploratory: not part of the pre-registered test."

## Proof checks (run on 15 Dec, thresholds fixed here)
- **Blockchain audit:** 5 coins chosen with seed **`20261215`**. Eligible = trending coins with at least one cited event. Sort eligible pool addresses ascending (plain string order), then partial Fisher-Yates with the `mulberry32` generator seeded with 20261215, taking the first 5. For every cited event of those coins fetch the transaction with `getTransaction` from a public Solana RPC and confirm the signer, the time (within 60 seconds) and the token amounts that moved in the pool's own token accounts (within 1%). Any mismatch is reported.
- **Adds-up check:** report how many coins close within the 15% gap, and list the ones that do not with the reason.
- **Blind second opinion:** a separate agent gets only each coin's raw numbers (`S`, `E`, the removals and adds, buy and sell totals, `k` inputs, flags) and this file, not the program's answers, and sorts every coin. Agreement rate and every disagreement are reported.
- **Reveal gate:** the flag is switched on only if the audit has 0 mismatches and the agreement is at least 80%. Otherwise the flag stays off and the owner is told.

## Version
`autopsy-rules-v1`, 10 Dec 2026. Any later change is a new version, listed here with its date and reason, and it must be made before the 15 Dec run.
