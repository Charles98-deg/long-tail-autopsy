"""Rolling rules v1: publish coin results (hourly) and the daily scoreboard.

    SCORING_DB_URL=postgres://... python scripts/rolling_publish.py

- Coin results (item 7): one row per coin and per primary lookalike, written once
  when the coin's checks are all taken or missed. Window 1 only after its result
  row is public (item 3). Rows are never changed (the table refuses it).
- Scoreboard (items 9 to 13): one row per UTC day, written on the first run at or
  after 01:15 UTC that day. Never changed.
- Does nothing before window 2 opens (15 Dec 2026 01:15 UTC), when nothing
  could be published, so no earlier run can look at a sealed outcome.
- Never prints the database address. `--synthetic` rehearses on made-up rows.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, time, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from analysis import rolling  # noqa: E402
from scripts.score import build, fetch  # noqa: E402

WINDOWS = "e.kind = 'scheduled' and e.t0 <= '2026-12-27T23:59:59Z'"
EVENTS_SQL = f"""
select event_id, pool, rank, dex_id, run_id, t0, l0::text, t0_value::text, w::text, grp
from collector.events e where {WINDOWS} order by event_id"""
CONTROLS_SQL = f"""
select c.event_id, c.list, c.pool, c.selection_run_id, c.censored_run_id,
       c.l0::text, c.t0_value::text, c.w::text
from collector.controls c join collector.events e using (event_id)
where {WINDOWS} order by c.event_id, c.list, c.pool"""
CHECKS_SQL = f"""
select k.event_id, k.subject_kind, k.pool, k.offset_h, k.due_at, k.state, k.taken_at,
       k.l::text, k.t::text, k.l_status, k.t_status
from collector.checks k join collector.events e using (event_id)
where {WINDOWS} order by k.event_id, k.pool, k.offset_h"""
W1_OPEN_SQL = "select count(*) from public.result_rows where reveal_at <= now()"
DONE_SQL = "select event_id, pool from public.coin_results"
DAY_SQL = "select count(*) from public.scoreboard_rows where day = %s"
SCORE_TIME = time(1, 15)

COIN_COLS = ["event_id", "study_window", "role", "pool", "t0", "grp", "l0", "l_1h", "l_6h", "l_24h",
             "l_48h", "l_72h", "status", "status_words", "status_at_h"]
BOARD_COLS = ["day", "finished_sets", "comparable_sets", "trending_share", "control_share", "difference",
              "ci_low", "ci_high", "trending_unknown_share", "control_unknown_share",
              "data_quality_limited", "label", "next_check_sets", "answer", "answer_check", "checks"]


def plan_writes(events, w1_open: bool, done: set, now: datetime, day_written: bool) -> tuple[list, dict | None]:
    coins = [r for r in rolling.coin_rows(events, w1_open) if (r["event_id"], r["pool"]) not in done]
    board = None
    if now.time() >= SCORE_TIME and not day_written:
        board = rolling.scoreboard(events, now.date().isoformat())
    return coins, board


def insert(cur, table: str, cols: list[str], row: dict) -> None:
    marks = ["%s::jsonb" if c == "checks" else "%s" for c in cols]
    vals = [json.dumps(row[c]) if c == "checks" else row[c] for c in cols]
    cur.execute(f"insert into public.{table} ({', '.join(cols)}) values ({', '.join(marks)}) "
                f"on conflict do nothing", vals)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--synthetic", action="store_true", help="made-up rows; no database")
    args = ap.parse_args(argv)
    now = datetime.now(timezone.utc)

    if args.synthetic:
        from tests.rolling_fixtures import synthetic_events
        coins, board = plan_writes(synthetic_events(), True, set(), now.replace(hour=2), False)
        print(json.dumps({"synthetic": True, "coin_rows": len(coins), "scoreboard": board}, indent=2, default=str))
        return 0

    if now < rolling.W2_START:
        print("Nothing to do: nothing is published before window 2 opens (15 Dec 2026 01:15 UTC).")
        return 0
    url = os.environ.get("SCORING_DB_URL")
    if not url:
        print("Refused: SCORING_DB_URL is not set.", file=sys.stderr)
        return 2

    import psycopg
    with psycopg.connect(url) as conn:
        w1_open = fetch(conn, W1_OPEN_SQL)[0]["count"] > 0
        done = {(r["event_id"], r["pool"]) for r in fetch(conn, DONE_SQL)}
        with conn.cursor() as cur:
            cur.execute(DAY_SQL, [now.date().isoformat()])
            day_written = cur.fetchone()[0] > 0
        ev, co, ch = fetch(conn, EVENTS_SQL), fetch(conn, CONTROLS_SQL), fetch(conn, CHECKS_SQL)
        events = build(ev, co, ch)
        if not w1_open:
            # Item 3: no window-1 outcome is computed before its result row is public.
            events = [e for e in events if rolling.window_of(e) != 1]
        coins, board = plan_writes(events, w1_open, done, now, day_written)
        with conn.cursor() as cur:
            for r in coins:
                insert(cur, "coin_results", COIN_COLS, r)
            if board:
                insert(cur, "scoreboard_rows", BOARD_COLS, board)
        conn.commit()
    print(f"Published {len(coins)} coin rows; scoreboard {'written' if board else 'not due'}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
