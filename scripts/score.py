"""The single scoring run (amendment item 4), 15 Dec 2026, 01:15 to 06:00 UTC.

Reads the stored study rows, scores them with analysis/scoring.py, writes the
one public result row and saves the full report to results/.

    SCORING_DB_URL=postgres://... python scripts/score.py

Safety:
- Refuses to read real data outside 15 Dec 01:15 to 06:00 UTC (items 4 and 6:
  nothing computes an outcome before the scoring run). There is no override.
- Refuses to run twice: if a result row exists, it stops (the table also
  refuses updates and deletes).
- Never prints the database address.

`--synthetic` scores made-up rows instead (no database, any time), so the
whole path can be rehearsed without looking at a real outcome.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from analysis.scoring import (Check, Event, Pool, in_run_window, result_row,  # noqa: E402
                              run_time, score, snapshot_sha256)

EVENTS_SQL = """
select event_id, pool, rank, dex_id, run_id, t0, l0::text, t0_value::text, w::text, grp
from collector.events where kind = 'scheduled' and t0 <= '2026-12-11T23:59:59Z' order by event_id"""

CONTROLS_SQL = """
select c.event_id, c.list, c.pool, c.selection_run_id, c.censored_run_id,
       c.l0::text, c.t0_value::text, c.w::text
from collector.controls c join collector.events e using (event_id)
where e.kind = 'scheduled' and e.t0 <= '2026-12-11T23:59:59Z' order by c.event_id, c.list, c.pool"""

CHECKS_SQL = """
select k.event_id, k.subject_kind, k.pool, k.offset_h, k.due_at, k.state, k.taken_at,
       k.l::text, k.t::text, k.l_status, k.t_status
from collector.checks k join collector.events e using (event_id)
where e.kind = 'scheduled' and e.t0 <= '2026-12-11T23:59:59Z' order by k.event_id, k.pool, k.offset_h"""

FULL_RUNS_SQL = """
select run_id from collector.runs where kind = 'scheduled' and pages_ok = 15 order by run_id"""

# Window 1 only (item 2; rolling rules item 2): window-2 rows never reach this count.
RESULT_EXISTS_SQL = "select count(*) from public.result_rows"


def dec(v) -> Decimal | None:
    return None if v is None else Decimal(str(v))


def ts(v) -> datetime | None:
    if v is None or isinstance(v, datetime):
        return v
    return datetime.fromisoformat(str(v).replace("Z", "+00:00"))


def build(events: list[dict], controls: list[dict], checks: list[dict]) -> list[Event]:
    """Rows (as dicts) to the objects analysis/scoring.py takes."""
    by_pool: dict[tuple[str, str], dict[int, Check]] = {}
    for r in checks:
        by_pool.setdefault((r["event_id"], r["pool"]), {})[int(r["offset_h"])] = Check(
            offset_h=int(r["offset_h"]), state=r["state"], l=dec(r["l"]), t=dec(r["t"]),
            l_status=r["l_status"], t_status=r["t_status"],
            due_at=ts(r["due_at"]), taken_at=ts(r["taken_at"]))
    out = {}
    for r in events:
        treated = Pool(r["pool"], dec(r["l0"]), dec(r["t0_value"]),
                       by_pool.get((r["event_id"], r["pool"]), {}))
        out[r["event_id"]] = Event(r["event_id"], treated, int(r["rank"]), r["dex_id"], r["run_id"],
                                   ts(r["t0"]), dec(r["w"]), r["grp"])
    for r in controls:
        e = out.get(r["event_id"])
        if e is None:
            continue
        pool = Pool(r["pool"], dec(r["l0"]), dec(r["t0_value"]),
                    by_pool.get((r["event_id"], r["pool"]), {}),
                    censor_at=run_time(r["censored_run_id"]) if r["censored_run_id"] else None,
                    selection_run_id=r["selection_run_id"])
        (e.primary if r["list"] == "primary" else e.relaxed).append(pool)
    return list(out.values())


def fetch(conn, sql: str) -> list[dict]:
    with conn.cursor() as cur:
        cur.execute(sql)
        names = [d[0] for d in cur.description]
        return [dict(zip(names, row)) for row in cur.fetchall()]


def write_row(conn, row: dict) -> None:
    cols = list(row)
    marks = ["%s::jsonb" if c == "details" else "%s" for c in cols]
    with conn.cursor() as cur:
        cur.execute(
            f"insert into public.result_rows ({', '.join(cols)}) values ({', '.join(marks)})",
            [row[c] for c in cols])
    conn.commit()


def synthetic_rows(seed: int = 7, n_sets: int = 30) -> tuple[list[dict], list[dict], list[dict], list[str]]:
    """Made-up rows in the database's shape, for rehearsals and tests."""
    import random
    rng = random.Random(seed)
    events, controls, checks = [], [], []
    base = datetime(2026, 12, 9, 0, 0, tzinfo=timezone.utc)
    runs = []
    for s in range(n_sets):
        t0 = base.replace(hour=s % 24, minute=15 * (s % 4))
        run_id = t0.strftime("%Y-%m-%dT%H:%M:%SZ")
        runs.append(run_id)
        eid = f"{s:064x}"
        events.append({"event_id": eid, "pool": f"T{s}", "rank": 1 + s % 40, "dex_id": ["pumpswap", "meteora"][s % 2],
                       "run_id": run_id, "t0": t0, "l0": "10000", "t0_value": "5000", "w": "0.95", "grp": "main"})
        pools = [("treated", f"T{s}", 0.5)] + [("control", f"C{s}_{j}", 0.3) for j in range(rng.choice([0, 1, 2, 3]))]
        for kind, pool, p_drop in pools:
            if kind == "control":
                controls.append({"event_id": eid, "list": "primary", "pool": pool, "selection_run_id": run_id,
                                 "censored_run_id": None, "l0": "10000", "t0_value": "5000", "w": "0.9"})
            l, t = 10000.0, 5000.0
            for hours in (1, 6, 24, 48, 72):
                due = t0.timestamp() + hours * 3600
                if rng.random() < p_drop / 3:
                    l, t = l * 0.1, t * (0.1 if rng.random() < 0.7 else 0.9)
                missed = rng.random() < 0.05
                checks.append({"event_id": eid, "subject_kind": kind, "pool": pool, "offset_h": hours,
                               "due_at": datetime.fromtimestamp(due, timezone.utc),
                               "taken_at": None if missed else datetime.fromtimestamp(due + 60, timezone.utc),
                               "state": "missed" if missed else "read",
                               "l": None if missed else f"{l:.2f}", "t": None if missed else f"{t:.2f}",
                               "l_status": None if missed else "ok", "t_status": None if missed else "ok"})
    return events, controls, checks, runs


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--synthetic", action="store_true", help="score made-up rows; no database")
    ap.add_argument("--out", default=str(ROOT / "results"), help="folder for the report")
    args = ap.parse_args(argv)
    now = datetime.now(timezone.utc)

    if args.synthetic:
        ev, co, ch, runs = synthetic_rows()
        report = score(build(ev, co, ch), runs)
        snap = snapshot_sha256({"events": ev, "controls": co, "checks": ch})
        print(json.dumps({"synthetic": True, "row": result_row(report, snap, now)}, indent=2, default=str))
        return 0

    if not in_run_window(now):
        print(f"Refused: the scoring run may only start between 15 Dec 2026 01:15 and 06:00 UTC "
              f"(now {now:%Y-%m-%d %H:%M} UTC). Use --synthetic to rehearse.", file=sys.stderr)
        return 2
    url = os.environ.get("SCORING_DB_URL")
    if not url:
        print("Refused: SCORING_DB_URL is not set.", file=sys.stderr)
        return 2

    import psycopg  # only needed for the real run
    with psycopg.connect(url) as conn:
        if fetch(conn, RESULT_EXISTS_SQL)[0]["count"]:
            print("Stopped: a result row already exists. The scoring run happens once.", file=sys.stderr)
            return 3
        ev, co, ch = fetch(conn, EVENTS_SQL), fetch(conn, CONTROLS_SQL), fetch(conn, CHECKS_SQL)
        runs = [r["run_id"] for r in fetch(conn, FULL_RUNS_SQL)]
        snap = snapshot_sha256({"events": ev, "controls": co, "checks": ch})
        report = score(build(ev, co, ch), runs)
        row = result_row(report, snap, now)
        out = Path(args.out)
        out.mkdir(parents=True, exist_ok=True)
        (out / "result-2026-12-15.json").write_text(
            json.dumps({"row": row, "report": report}, indent=2, default=str) + "\n")
        write_row(conn, {**row, "details": json.dumps(report, default=str)})
    print(f"Scored {row['matched_sets']} matched sets; snapshot sha256 {snap}. Report in {out}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
