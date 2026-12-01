# Trending Autopsy

When a young Solana pool enters Coingecko's onchain trending list, how often does its
liquidity collapse within 72 hours, compared with matched pools that did not trend?

Data by Coingecko API. Study design is pre-registered in `docs/METHODOLOGY.md` (committed before any data).

## How Coingecko API is used
Trending pools, new pools, multi-pool lookup, pool OHLCV, liquidity events (Analyst plan).
Field names are checked against a schema contract (`collector/schema.py`).

## How Solana is used
All pools, tokens and transactions are Solana onchain data; a 50-pool sample is cross-checked
against Solana RPC / Solscan (see PLAN.md).

## Run it (no key needed for tests)
    pip install -r requirements.txt
    make test     # 28 tests, synthetic and fixture data only
    make demo     # synthetic known-answer calibration
    cp .env.example .env   # add COINGECKO_API_KEY only locally; never commit it

Status: collector and estimator built and tested on synthetic data. Setup for Claude Code is in `docs/SETUP_CHECKLIST.md`. No real Solana response has been collected yet; results are not available.
