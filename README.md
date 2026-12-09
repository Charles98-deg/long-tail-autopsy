# Trending Autopsy

When a young Solana pool enters CoinGecko's onchain trending list, how often does its
liquidity collapse within 72 hours, compared with matched pools that did not trend?

**Live site:** https://trendautopsy.vercel.app/ (backup: https://charles98-deg.github.io/long-tail-autopsy/)

Powered by CoinGecko. The study design is pre-registered in `docs/METHODOLOGY.md`
(committed before any data), with a dated amendment in `docs/METHODOLOGY_AMENDMENT_2026-12-07.md`.
The method was frozen on 8 Dec 2026 (git tag `analysis-freeze`).

## How it works
A timer calls one function every 15 minutes. The function reads CoinGecko and writes to a
private part of a Supabase database. A small, safe copy goes to a public part, which the
static website reads. Diagrams drawn from the real code: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
Live state and the one-line OFF command: [`docs/STATUS.md`](docs/STATUS.md).
Decisions and reasons: [`docs/DECISIONS.md`](docs/DECISIONS.md).

## How the CoinGecko API is used
Trending pools, new pools, multi-pool lookup (with composition), multi-token liquidity,
pool OHLCV, liquidity events, and megafilter control selection (Analyst plan).
The key lives only in Supabase secrets. Raw CoinGecko responses are stored privately and
never published; the site shows derived numbers only.

## How Solana is used
Every pool in the study is a Solana onchain pool (network `solana`). A random-sample
cross-check against Solana RPC is part of the plan (`docs/PLAN.md`) and is **not built yet**.

## Results
None are shown before 15 Dec 2026. Each pool's check-in numbers are public; the overall
result stays hidden until the pre-registered scoring run (see the amendment).

## Run the tests (no key needed)
    pip install -r requirements.txt
    python -m pytest -q                      # Python: statistics, collector, scripts
    bun --no-env-file test ./tests_ts/       # site and collector TypeScript
    make demo                                # synthetic known-answer calibration

Database tests need a local Supabase stack (see `supabase/tests/` and `tests_db/`).
Never commit an API key or `.env`.
