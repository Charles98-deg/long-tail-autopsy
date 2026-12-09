# Architecture

A timer calls one function every 15 minutes. The function reads CoinGecko and writes to a private part of the database. A small, safe copy goes to a public part, which the website reads.

Collection start S = 2026-12-08T19:30:01Z (`docs/METHODOLOGY.md:190`).

Short names in the proofs: `C.sql` = `supabase/migrations/20261207190000_collector.sql`, `S.sql` = `supabase/migrations/20261208190000_status.sql`, `on.sql` = `supabase/ops/switch_on.sql`, `fn/` = `supabase/functions/collector/`.

## 1. System map

```mermaid
flowchart LR
  cron["pg_cron: every 15 minutes"] -->|"pg_net POST + password"| fn["Edge function: collector"]
  vault[("vault: collector_secret")] -.-> cron
  fn <-->|"HTTPS"| cg["CoinGecko Pro API"]
  fn -->|"login: collector_writer"| priv[("Private schema: collector")]
  priv -->|"refresh_board()"| board[("board_rows / board_v")]
  priv -->|"publish_status()"| status[("status_rows / status_v")]
  result[("result_rows / result_v")]
  board --> site["Website: site/ on GitHub Pages"]
  status --> site
  result --> site
  gha["GitHub Actions: pages"] -->|"publishes"| site
  smoke["GitHub Actions: smoke, hourly"] -->|"checks"| status
  smoke --> site
  admin["Owner: collector_admin.py"] -->|"passwords, switch-on"| vault
```

- `switch_on.sql` also books a job that stops the timer on 15 Dec at 01:10 UTC.
- No code in this repo writes `result_rows` yet. The migration says a scoring run will.
- `ci` runs tests on every push and pull request. `rate-probe` is started by hand. Neither is part of the live system.

Proof:
- `cron.schedule` on.sql:10, `net.http_post` on.sql:11, `vault.decrypted_secrets` on.sql:14
- `collector_writer` C.sql:13, `collector` schema C.sql:4, `refresh_board` C.sql:482, `publish_status` S.sql:18
- `board_rows` C.sql:423, `board_v` C.sql:466, `status_rows` S.sql:3, `status_v` S.sql:14
- `result_rows` C.sql:445, `result_v` C.sql:467
- `switch_on` `scripts/collector_admin.py`:109, `status_v` check `scripts/smoke.sh`:18, pages path `.github/workflows/pages.yml`:26

## 2. One watcher run

```mermaid
sequenceDiagram
  participant T as pg_cron + pg_net
  participant F as collector function
  participant D as Database
  participant G as CoinGecko
  T->>F: POST with x-collector-secret
  F->>F: gate() checks method and password
  F->>D: begin_run()
  alt another run holds the lock, or slot already used
    D-->>F: busy or slot_taken
    F->>D: info alert
    F-->>T: 200 with that status
  else ok
    D-->>F: ok
    Note over F,G: Before each call: reserve_call(). After each try: save to api_calls, and any body to raw_responses
    F->>D: take_restart()
    F->>G: /key (only if not yet read today)
    Note over F,D: If the call brake is on: no new pools, no lookalike search. Checks go on
    F->>D: beat("checks")
    F->>D: mark checks over 60 minutes late as missed
    F->>G: read due pools and their tokens
    F->>D: save checks
    F->>D: beat("sweep")
    F->>G: trending_pools, 3 durations x 5 pages
    F->>D: sweep_pages, list_entries, first_seen
    Note over F,D: First scheduled run with all 15 pages sets S in arming
    F->>D: beat("entries")
    F->>G: read new top-40 pools
    F->>D: events and their 1h, 6h, 24h, 48h, 72h checks
    F->>D: beat("controls")
    F->>G: megafilter search for lookalikes
    F->>D: controls and their checks, then censor()
    F->>D: finish_run()
    D->>D: trigger runs publish_status() (scheduled runs)
    F->>D: refresh_board()
    F-->>T: 200 with pooled counts
  end
```

- If the run throws after it starts, it logs a `run_failed` alert, calls `finish_run` with `failed` and answers 500. The board is not refreshed.
- A run that dies silently is marked `killed` by the next `begin_run`.
- Time budget is 110 seconds. Work that does not fit is not asked, and the run may end `partial`.

Proof:
- `gate` fn/core/auth.ts:15, `runTick` fn/core/tick.ts:58, `x-collector-secret` on.sql:13
- `begin_run` C.sql:371, `reserve_call` C.sql:335, `take_restart` C.sql:355, `beat` C.sql:400
- `finish_run` C.sql:410, `refresh_board` C.sql:482, `publish_status` S.sql:18
- `expireChecks` fn/core/tick.ts:268, `takeChecks` fn/core/tick.ts:282, `takeEntries` fn/core/tick.ts:327
- `selectControls` fn/core/select.ts:74, `censor` fn/core/select.ts:42
- `api_calls` C.sql:60, `raw_responses` C.sql:47, `alerts` C.sql:82, `arming` C.sql:17
- `sweep_pages` C.sql:91, `list_entries` C.sql:99, `first_seen` C.sql:112
- `events` C.sql:125, `controls` C.sql:159, `checks` C.sql:175

## 3. User journey on the website

This is the **intended** site. Another helper is building it. The `site/` in this copy of the repo is still an older one-page snapshot: it reads `data/board.json`, does not use `contract.js`, and its content policy only allows requests to its own address.

```mermaid
flowchart TD
  open(["Visitor opens the site"]) --> board["Board: one row per trending pool"]
  board -->|"pick or search a pool"| found{"Row exists?"}
  found -->|"yes"| pool["Pool: dollar readings and lookalike count"]
  found -->|"no"| none["Not in study"]
  board --> finding["Finding"]
  finding --> reveal{"Result row visible?"}
  reveal -->|"no"| sealed["No result yet"]
  reveal -->|"yes"| shown["Overall result"]
  board --> method["Method"]
  bv[("board_v")] -->|"boardUrl()"| board
  bv --> pool
  sv[("status_v")] -->|"statusUrl(): last updated, stale banner"| board
  rv[("result_v")] -->|"resultUrl()"| finding
```

Before the result is revealed the site shows raw dollar readings only: no outcome words, no percent of entry, no 20% line, no lookalike names (`docs/CONTRACT.md`).

Proof:
- `board_v` C.sql:466, `status_v` S.sql:14, `result_v` C.sql:467
- `boardUrl` `site/contract.js`:51, `resultUrl` `site/contract.js`:52, `statusUrl` `site/contract.js`:54
- "Not in study" `docs/CONTRACT.md`:125, stale banner `docs/CONTRACT.md`:99
- View names Board, Pool, Finding, Method come from the build brief, not from code in this repo.

## 4. What is public and what is private

```mermaid
flowchart LR
  subgraph PUBLIC["Public: anyone with the publishable key"]
    bv["board_rows / board_v"]
    sv["status_rows / status_v"]
    rv["result_rows / result_v: no row before reveal_at"]
  end
  subgraph PRIVATE["Private: collector schema"]
    raw["raw_responses, api_calls"]
    lists["sweep_pages, list_entries, first_seen"]
    study["events, controls, control_pools, checks"]
    ops["arming, run_lock, runs, call_budget, key_usage, alerts"]
  end
  subgraph SECRETS["Secrets: never in the repo"]
    keys["COINGECKO_API_KEY, COLLECTOR_SECRET, COLLECTOR_DB_URL"]
    copies["vault collector_secret, ~/.collector_secret"]
  end
  visitor(["Visitor: anon"]) -->|"read only"| PUBLIC
  visitor -.-x|"refused"| PRIVATE
  writer["collector_writer"] -->|"read, insert, limited update"| PRIVATE
  PRIVATE -->|"allowed columns only"| PUBLIC
```

- `anon` and `authenticated` may only read the three public tables and their views. `result_rows` cannot show a row before 15 Dec 01:15 UTC at the earliest.
- `collector_writer` has no delete or truncate. It reaches the public tables only through database functions.
- `service_role` is also shut out of the `collector` schema and the public tables. The database owner can still see everything.
- The site's key in `site/config.js` is public on purpose. It is not the CoinGecko key.

Proof:
- `board_rows` C.sql:423, `board_v` C.sql:466, `status_rows` S.sql:3, `status_v` S.sql:14
- `result_rows` C.sql:445, `result_v` C.sql:467, reveal rule `result_after_reveal` C.sql:463
- `raw_responses` C.sql:47, `api_calls` C.sql:60, `sweep_pages` C.sql:91, `list_entries` C.sql:99, `first_seen` C.sql:112
- `events` C.sql:125, `controls` C.sql:159, `control_pools` C.sql:152, `checks` C.sql:175
- `arming` C.sql:17, `run_lock` C.sql:25, `runs` C.sql:32, `call_budget` C.sql:68, `key_usage` C.sql:75, `alerts` C.sql:82
- Locks: C.sql:5, C.sql:477, C.sql:536, C.sql:541, S.sql:15
- Secret names fn/index.ts:13, fn/index.ts:16, fn/index.ts:17; `SECRET_FILE` `scripts/collector_admin.py`:28
