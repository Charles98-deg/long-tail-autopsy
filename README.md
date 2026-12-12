# Trending Autopsy

When a young Solana pool enters CoinGecko's onchain trending list, how often does its
liquidity collapse within 72 hours, compared with matched pools that did not trend?

**Live site:** https://trendautopsy.vercel.app (backup: https://charles98-deg.github.io/long-tail-autopsy/)

Built for the CoinGecko x Superteam "Long Tail" hackathon, Analytics, Data & Media track.
The whole project was built during the hackathon (first commit 1 Dec 2026), so there is no older project behind it.

Powered by CoinGecko. The study design is pre-registered in `docs/METHODOLOGY.md`
(committed before any data), with a dated amendment in `docs/METHODOLOGY_AMENDMENT_2026-12-07.md`.
The method was frozen on 8 Dec 2026 (git tag `analysis-freeze`).

| Board | One pool | Finding |
|---|---|---|
| ![Board on a phone](docs/screens/readme/1-board.png) | ![A pool page on a phone](docs/screens/readme/2-pool.png) | ![Finding page on a phone](docs/screens/readme/3-finding.png) |

Screenshots are of the live site at 360 px wide, taken 10 Dec 2026. The overall result stays sealed until 15 Dec 2026.

## How it works
A timer calls one function every 15 minutes. The function reads CoinGecko and writes to a
private part of a Supabase database. A small, safe copy goes to a public part, which the
static website reads. Diagrams drawn from the real code: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
Live state and the one-line OFF command: [`docs/STATUS.md`](docs/STATUS.md).
Decisions and reasons: [`docs/DECISIONS.md`](docs/DECISIONS.md).

## Setup
You can look at the product with no setup: open the live site. To run the code yourself:

1. Clone the repo and enter it.
2. Copy the env file: `cp .env.example .env`, then put your own CoinGecko API key after `COINGECKO_API_KEY=`. `.env` is git-ignored. Never commit it.
3. Install Python 3 and run `pip install -r requirements.txt`.
4. Install [Bun](https://bun.sh) for the site and collector tests.
5. Check the key without printing it: `python scripts/check_key.py`.
6. Run the tests (no key needed): `python -m pytest -q`, then `bun --no-env-file test ./tests_ts/`.
7. Run the site locally: `python3 -m http.server 8765 --directory site`, then open http://localhost:8765. It reads the public, read-only database views, so it needs no key.
8. Optional, a synthetic known-answer calibration of the statistics: `make demo`.

The hosted collector (a Supabase Edge Function plus a 15-minute timer) is described in
[`supabase/README.md`](supabase/README.md) and [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
Its secrets (`COINGECKO_API_KEY`, `COLLECTOR_DB_URL`, `COLLECTOR_SECRET`) are set in Supabase and are listed by name only in `.env.example`.

## How the CoinGecko API is used
CoinGecko data is the core of the product: it decides which pools are studied, what their
liquidity is at each check, and which pools serve as lookalikes. Every call uses the onchain
endpoints of the CoinGecko Pro API (base `https://pro-api.coingecko.com/api/v3`, header
`x-cg-pro-api-key`, network id `solana`), runs every 15 minutes, and backs off on HTTP 429.

| Endpoint | What it is for |
|---|---|
| `GET /onchain/networks/solana/trending_pools` (`duration=24h`, pages, `include=base_token,quote_token,dex`) | The trending list. A pool enters the study when it is first seen in the top 40. |
| `GET /onchain/networks/solana/pools/multi/{addresses}` (`include_composition=true`) | Pool liquidity (`reserve_in_usd`), age, exchange and token composition at entry and at each check (1h, 6h, 24h, 48h, 72h). |
| `GET /onchain/networks/solana/tokens/multi/{addresses}` | The token's total liquidity across all its pools, used by the "lost its money" rule. |
| `GET /onchain/pools/megafilter` (Analyst plan) | Picks up to three lookalike pools that were not trending, matched on exchange, age and liquidity band. |
| `GET /key` | Confirms the plan and limits. Prints no secret. |

The key lives only in Supabase secrets and in the git-ignored `.env`. Raw CoinGecko responses are
stored privately and never published: the site shows derived numbers only.

Attribution follows CoinGecko's attribution guide: "Powered by CoinGecko" as a link in every page header,
the official CoinGecko API logo with "Data powered by" in every page footer, and "On-chain data provided by
GeckoTerminal". Statuses and results are computed by this project, not CoinGecko fields, and every footer says so.

## How Solana is used
Two ways, and the second does not go through CoinGecko at all.

**1. The study's coins are Solana pools.** Every case is a Solana onchain pool, read through
CoinGecko's `solana` onchain network. Each coin page shows the pool address with a copy button and
links to GeckoTerminal and to [Solscan](https://solscan.io), so anyone can check a case on the chain.

**2. "Checked on Solana", read straight from the chain.** Every coin page (and the page for any
Solana pool address, tracked or not: `#/pool/<address>`) reads the coin from a free public Solana
node, in the visitor's browser. Read-only: no wallet, no signature, no fee, no key. Code:
`site/solana.js`, tests: `tests_ts/solana.test.ts`.

| Question on the page | Solana call (JSON-RPC) | What is read |
|---|---|---|
| Can anyone make more of this coin? | `getAccountInfo` on the coin's mint, `jsonParsed` | `mintAuthority`: empty means nobody can |
| Can anyone freeze holders' coins? | same call | `freezeAuthority`; for newer Token-2022 coins also a `permanentDelegate` |
| Share held by the 10 biggest holders | `getTokenLargestAccounts`, then `getMultipleAccounts` for the owners | the 20 biggest token accounts, grouped by owner, with the pool's own accounts left out. Free public nodes often refuse this question; the line then says so |
| Share of all coins inside the pool | the mint's supply and the pool's coin vault, from the calls above | how much of the coin sits in the pool and how much is held outside it |
| Money in the pool, read on Solana | `getAccountInfo` on the pool account, then `getMultipleAccounts` on its two vaults | the pool's own bytes say where it keeps its two coins; the vault balances are what it really holds, valued at CoinGecko's prices and set beside CoinGecko's `reserve_in_usd` |

One CoinGecko call (GeckoTerminal's keyless `/networks/solana/pools/{address}`) says which coin the
pool trades and what CoinGecko reports. Nodes used: `api.mainnet-beta.solana.com`, then
`solana-rpc.publicnode.com` if the first is busy. Each line fails on its own and says so.
Limits, stated on the page: the pool's vaults are read only for exchanges whose pool layout the
code knows (PumpSwap, which is most of the study, Raydium AMM v4 and Raydium CPMM), and a layout is
trusted only when the two coin addresses inside it are exactly the pool's two coins; any other
exchange gets a plain "cannot be read on its own" line, never a guess. Free public nodes refuse
some questions at busy times; the line then says which node refused. The holder share covers the
20 biggest accounts. A "yes" is a warning sign, not proof of a scam.

The panel is display only. It never feeds the study, its rules or its count (`docs/DECISIONS.md`
item 32).

## Results
None are shown before 15 Dec 2026. Each pool's check-in numbers are public; the overall
result stays hidden until the pre-registered scoring run (see the amendment).

## Tests
    python -m pytest -q                      # Python: statistics, collector, scripts
    bun --no-env-file test ./tests_ts/       # site and collector TypeScript
    make demo                                # synthetic known-answer calibration

Database tests need a local Supabase stack (see `supabase/README.md`, `supabase/tests/` and `tests_db/`).
Never commit an API key or `.env`.
