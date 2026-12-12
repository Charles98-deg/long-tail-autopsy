# Contract: what the website may read

Source: `supabase/migrations/20261207190000_collector.sql`. Machine copy: `docs/contract.json`. The site's only door: `site/contract.js`. Sealing rule: amendment item 6.

Three views, read with the project's publishable (public) key. Everything else is off limits.

## `board_v`: one row per trending pool in the study

| Field | Type | Can be empty | What it is |
|---|---|---|---|
| `pool_address` | text | no | Solana pool address; the row's key |
| `pool_name` | text | yes | Name as CoinGecko sent it. Untrusted text |
| `dex_id` | text | yes | Exchange id, for example pumpswap |
| `rank_at_entry` | integer | no | Rank on the trending list when it entered |
| `t0` | timestamp with time zone | no | Entry time, UTC |
| `age_at_t0_s` | bigint | no | Pool age at entry, seconds |
| `w` | numeric | no | Share of the token's liquidity in this pool at entry |
| `group_label` | text | no | Main or outside group, set at entry. Values: `Main group`, `Outside main group` |
| `control_count` | integer | no | How many lookalikes. Never which ones |
| `l0_usd` | numeric | no | Pool liquidity at entry, US dollars |
| `chk_1h_state` | text | no | 1h check. Values: `read`, `missed (request failed)`, `not yet due` |
| `chk_1h_l_usd` | numeric | yes | Pool liquidity at the 1h check; null if not read or no value came back |
| `chk_6h_state` | text | no | 6h check. Values: `read`, `missed (request failed)`, `not yet due` |
| `chk_6h_l_usd` | numeric | yes | Pool liquidity at the 6h check; null if not read or no value came back |
| `chk_24h_state` | text | no | 24h check. Values: `read`, `missed (request failed)`, `not yet due` |
| `chk_24h_l_usd` | numeric | yes | Pool liquidity at the 24h check; null if not read or no value came back |
| `chk_48h_state` | text | no | 48h check. Values: `read`, `missed (request failed)`, `not yet due` |
| `chk_48h_l_usd` | numeric | yes | Pool liquidity at the 48h check; null if not read or no value came back |
| `chk_72h_state` | text | no | 72h check. Values: `read`, `missed (request failed)`, `not yet due` |
| `chk_72h_l_usd` | numeric | yes | Pool liquidity at the 72h check; null if not read or no value came back |
| `collector_last_run_at` | timestamp with time zone | yes | When the watcher last finished a scheduled run |
| `collector_last_status` | text | yes | How that run ended. Values: `ok`, `partial`, `failed`, `killed` |

Example (made up):

```json
{
  "pool_address": "EXAMPLE1111111111111111111111111111111111111",
  "pool_name": "EXAMPLE / SOL",
  "dex_id": "pumpswap",
  "rank_at_entry": 4,
  "t0": "2026-12-09T10:15:00+00:00",
  "age_at_t0_s": 49620,
  "w": 0.93,
  "group_label": "Main group",
  "control_count": 3,
  "l0_usd": 64000,
  "chk_1h_state": "read",
  "chk_1h_l_usd": 61000,
  "chk_6h_state": "missed (request failed)",
  "chk_6h_l_usd": null,
  "chk_24h_state": "not yet due",
  "chk_24h_l_usd": null,
  "chk_48h_state": "not yet due",
  "chk_48h_l_usd": null,
  "chk_72h_state": "not yet due",
  "chk_72h_l_usd": null,
  "collector_last_run_at": "2026-12-09T17:00:40+00:00",
  "collector_last_status": "ok"
}
```

## `result_v`: one row, empty until the reveal

| Field | Type | Can be empty | What it is |
|---|---|---|---|
| `id` | smallint | no | Always 1 |
| `label` | text | no | Name of the scored cohort |
| `trending_share` | numeric | yes | Fraction 0 to 1 of trending pools that lost 80%+ |
| `control_share` | numeric | yes | Same for lookalikes |
| `difference` | numeric | yes | trending_share minus control_share |
| `ci_low` | numeric | yes | 95% range of the difference, low |
| `ci_high` | numeric | yes | 95% range of the difference, high |
| `matched_sets` | integer | yes | Trending pools compared with at least one lookalike |
| `snapshot_sha256` | text | no | Fingerprint of the scored data |
| `scored_at` | timestamp with time zone | no | When it was scored |
| `reveal_at` | timestamp with time zone | no | Before this time the view returns no row |
| `claim` | text | yes | Claim rule outcome (amendment item 5): exploratory, up, down or not_distinguishable |
| `sets_left_out` | integer | yes | Matched sets left out of the comparison (no reading in one arm) |
| `trending_pools` | integer | yes | Trending pools in the scored cohort, all sets included |
| `control_pools` | integer | yes | Lookalike pools in the scored cohort, all sets included |
| `trending_unknown_share` | numeric | yes | Fraction 0 to 1 of trending pools whose outcome is unknown |
| `control_unknown_share` | numeric | yes | Same for lookalikes |
| `data_quality_limited` | boolean | yes | True when either unknown share is over 15% |
| `pool_drop_trending_share` | numeric | yes | Fraction 0 to 1 of trending pools whose own pool lost 80%+ (token may live on elsewhere) |
| `pool_drop_control_share` | numeric | yes | Same for lookalikes |
| `pool_drop_difference` | numeric | yes | pool_drop_trending_share minus pool_drop_control_share |
| `pool_drop_ci_low` | numeric | yes | 95% range of the pool-drop difference, low |
| `pool_drop_ci_high` | numeric | yes | 95% range of the pool-drop difference, high |
| `migration_share_trending` | numeric | yes | Of trending pool drops, the share where the token kept its money elsewhere |
| `migration_share_control` | numeric | yes | Same for lookalikes |
| `details` | jsonb | yes | The full scoring report: secondary outcomes, sensitivities, counts |

Example (made up):

```json
{
  "id": 1,
  "label": "EXAMPLE, NOT REAL DATA",
  "trending_share": 0.5,
  "control_share": 0.4,
  "difference": 0.1,
  "ci_low": -0.02,
  "ci_high": 0.22,
  "matched_sets": 100,
  "snapshot_sha256": "0000000000000000000000000000000000000000000000000000000000000000",
  "scored_at": "2026-12-15T02:00:00+00:00",
  "reveal_at": "2026-12-15T02:00:00+00:00",
  "claim": "exploratory",
  "sets_left_out": 3,
  "trending_pools": 40,
  "control_pools": 96,
  "trending_unknown_share": 0.05,
  "control_unknown_share": 0.0729,
  "data_quality_limited": false,
  "pool_drop_trending_share": 0.55,
  "pool_drop_control_share": 0.41,
  "pool_drop_difference": 0.14,
  "pool_drop_ci_low": -0.02,
  "pool_drop_ci_high": 0.3,
  "migration_share_trending": 0.18,
  "migration_share_control": 0.22,
  "details": {
    "note": "made up"
  }
}
```

## `status_v`: the watcher's heartbeat, one row (empty before the first scheduled run)

Source: `supabase/migrations/20261208190000_status.sql`. Use it for the "last updated" stamp and the stale banner.

| Field | Type | Can be empty | What it is |
|---|---|---|---|
| `id` | smallint | no | Always 1 |
| `last_run_at` | timestamp with time zone | no | When the watcher last finished a scheduled run |
| `last_status` | text | no | ok, partial or failed |
| `last_pages_ok` | integer | yes | List pages read in that run, of 15 |
| `last_calls` | integer | yes | CoinGecko calls in that run |
| `high_alerts_1h` | integer | no | Serious alerts in the hour before that run ended |
| `brake_stopped` | boolean | no | True when the daily call limit has stopped the watcher |

## `coin_results_v`: one row per coin and per primary lookalike, once its 72 hours are over

Rolling rules v1, item 7 (`docs/METHODOLOGY_AMENDMENT_2026-12-12_ROLLING.md`). Written once by `scripts/rolling_publish.py`; never changed. Window-1 rows are hidden from the public until the window-1 result is revealed. Token totals stay private.

| Field | Type | Empty? | Meaning |
|---|---|---|---|
| `event_id` | text | no | The study event (one trending coin and its lookalikes) |
| `pool` | text | no | Pool address |
| `study_window` | smallint | no | 1 or 2 |
| `role` | text | no | trending or lookalike (trending, lookalike) |
| `t0` | timestamp with time zone | no | Time the trending coin was first seen in the top 40 |
| `grp` | text | no | main or outside (the trending coin's group) |
| `l0` | numeric | yes | Liquidity in USD at t0 |
| `l_1h` | numeric | yes | Liquidity in USD at the 1h check, empty if not read |
| `l_6h` | numeric | yes | Same at 6h |
| `l_24h` | numeric | yes | Same at 24h |
| `l_48h` | numeric | yes | Same at 48h |
| `l_72h` | numeric | yes | Same at 72h |
| `status` | text | no | Rolling rules item 7 (collapse, migration, drop_unclear, no_drop, censored, not_enough_data) |
| `status_words` | text | no | The status in plain words |
| `status_at_h` | smallint | yes | Check (hours) where a fall was first seen |
| `published_at` | timestamp with time zone | no | When the row was written |

## `scoreboard_v`: one row per UTC day for the rolling study (window 2 onward)

Rolling rules v1, items 9 to 13. Written once a day from 01:15 UTC; never changed. The 95% range is descriptive; only a fixed check in `checks` can give an answer.

| Field | Type | Empty? | Meaning |
|---|---|---|---|
| `day` | date | no | UTC day of this scoreboard row |
| `written_at` | timestamp with time zone | no | When the row was written |
| `finished_sets` | integer | no | Rolling-study main-group sets whose coin result is out |
| `comparable_sets` | integer | no | Of those, sets with a counted check on both sides (item 23) |
| `trending_share` | numeric | yes | Weighted 72h share of trending coins whose money fell 80%+ |
| `control_share` | numeric | yes | Same for lookalikes |
| `difference` | numeric | yes | trending_share minus control_share |
| `ci_low` | numeric | yes | Descriptive 95% range, low edge (never a claim) |
| `ci_high` | numeric | yes | Descriptive 95% range, high edge |
| `trending_unknown_share` | numeric | yes | Not-enough-data share, trending coins |
| `control_unknown_share` | numeric | yes | Not-enough-data share, lookalikes |
| `data_quality_limited` | boolean | no | Either share above 15% |
| `label` | text | no | Rolling rules item 13 (too_early, early_read, answer, no_difference_shown) |
| `next_check_sets` | integer | yes | Comparable sets needed for the next fixed check |
| `answer` | text | yes | more_often or less_often, set only when a fixed check crossed |
| `answer_check` | smallint | yes | Which fixed check (1 to 3) gave the answer |
| `checks` | jsonb | no | Each fixed check: sets, made, level, range, answer |

## Hidden until the 15 Dec scoring

- The overall result. The database returns no row before `reveal_at`, which cannot be earlier than 15 Dec 01:15 UTC.
- Any outcome word per pool: "Lost 80%+", "Pool dropped, token held", "No 80% drop seen". The site must not compute them, show a percent of entry, or draw a 20% line. It shows raw dollar readings only.
- Lookalike names and readings. Only `control_count`.
- Never public: raw CoinGecko responses, token totals, the `collector` schema.

## Statuses the site can show before the reveal

| Status | Rule |
|---|---|
| Tracking | some check is still `not yet due` |
| Missed check | a check is `missed (request failed)` |
| Outside main group | `group_label` says so |
| Not in study | a searched address has no row |

A `read` check with an empty reading shows as "read" with a dash.

## Where the approved screens ask for more than the data has

- Pool page names two lookalikes: show the count only (up to three, not two).
- 24h volume, and the list of older pools "not in the study": not stored in the public view. Leave them out.
- Percent left and the 20% line: sealed, leave out until after scoring.
- After-reveal page wants missed check-ins and lookalike pool count, and per-pool outcome words: not in either view. Needs a second migration with the scoring script (due 12 Dec). Until then the site leaves them out.

## Tests both sides must pass

- `bun test ./tests_ts/contract.test.ts` (site and document)
- `bun test ./tests_db/contract.test.ts` (local database)
