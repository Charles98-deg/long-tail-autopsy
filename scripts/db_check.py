"""Check that the SCORING_DB_URL secret will work, without reading any study data.

    SCORING_DB_URL=postgres://... python scripts/db_check.py

What it does (and only this):
- connects with the secret;
- asks Postgres to *plan* (EXPLAIN, never run) every query the 15 Dec scoring run
  and the rolling publisher will run, so a missing table, column or read right
  shows up now instead of at 01:15 UTC;
- plans the three INSERT statements too (EXPLAIN never runs them);
- checks the role may insert into the three public result tables, and that row-level
  security does not apply to it (with RLS on, the count would read 0 rows and its
  insert would be refused, while a plain EXPLAIN still passes);
- counts result rows (0 before the count; this is not an outcome).

It never prints the database address. It reads no rows from the collector
tables, so it computes nothing about any coin (methodology items 4 and 6).

Exit codes (also written as a GitHub annotation so they can be read without logs):
  0 ok | 10 secret not set | 11 cannot reach the database | 12 login refused
  13 a query cannot be planned | 14 missing insert right | 15 row-level security applies
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

INSERT_TABLES = ("public.result_rows", "public.coin_results", "public.scoreboard_rows")
READ_TABLES = ("collector.events", "collector.controls", "collector.checks", "collector.runs")


def queries_to_plan() -> dict[str, str]:
    from scripts import rolling_publish as rp
    from scripts import score as sc
    out = {f"score.{n}": getattr(sc, n) for n in
           ("EVENTS_SQL", "CONTROLS_SQL", "CHECKS_SQL", "FULL_RUNS_SQL", "RESULT_EXISTS_SQL")}
    out.update({f"rolling.{n}": getattr(rp, n) for n in
                ("EVENTS_SQL", "CONTROLS_SQL", "CHECKS_SQL", "W1_OPEN_SQL", "DONE_SQL")})
    out["rolling.DAY_SQL"] = rp.DAY_SQL.replace("%s", "'2026-12-15'")
    for table, cols in (("result_rows", result_columns()), ("coin_results", rp.COIN_COLS),
                        ("scoreboard_rows", rp.BOARD_COLS)):
        out[f"insert.{table}"] = (f"insert into public.{table} ({', '.join(cols)}) "
                                  f"values ({', '.join('null' for _ in cols)})")
    return out


def result_columns() -> list[str]:
    """The columns score.py writes, taken from a made-up run (no database)."""
    from datetime import datetime, timezone
    from scripts import score as sc
    ev, co, ch, runs = sc.synthetic_rows()
    row = sc.result_row(sc.score(sc.build(ev, co, ch), runs), "0" * 64, datetime.now(timezone.utc))
    return [*row, "details"]


def classify(exc: Exception) -> int:
    msg = str(exc).lower()
    if "password authentication failed" in msg or "authentication" in msg or "tenant or user not found" in msg:
        return 12
    return 11


def report(code: int, words: str) -> int:
    level = "notice" if code == 0 else "error"
    print(f"::{level} title=db_check {code}::{words}")
    print(words, file=sys.stderr if code else sys.stdout)
    return code


def main() -> int:
    url = os.environ.get("SCORING_DB_URL")
    if not url:
        return report(10, "SCORING_DB_URL is not set for this workflow.")
    import psycopg
    try:
        conn = psycopg.connect(url, connect_timeout=20)
    except Exception as exc:  # message may hold the host name, so it is not printed
        code = classify(exc)
        words = ("Login refused: wrong user or password in SCORING_DB_URL." if code == 12 else
                 "Cannot reach the database. If SCORING_DB_URL uses db.<project>.supabase.co "
                 "(IPv6 only), GitHub runners cannot reach it: use the Session pooler string instead.")
        return report(code, words)
    with conn:
        with conn.cursor() as cur:
            for name, sql in queries_to_plan().items():
                try:
                    cur.execute("explain " + sql)
                    cur.fetchall()
                except Exception as exc:
                    conn.rollback()
                    return report(13, f"{name} cannot be planned: {type(exc).__name__}.")
            for table in INSERT_TABLES:
                cur.execute("select has_table_privilege(%s, 'INSERT')", [table])
                if not cur.fetchone()[0]:
                    return report(14, f"The role in SCORING_DB_URL may not insert into {table}.")
            for table in READ_TABLES + INSERT_TABLES:
                cur.execute("select row_security_active(%s)", [table])
                if cur.fetchone()[0]:
                    return report(15, f"Row-level security applies to the role in SCORING_DB_URL on "
                                      f"{table}: use the table owner (postgres) connection string.")
            cur.execute("select count(*) from public.result_rows")
            n = cur.fetchone()[0]
    return report(0, f"SCORING_DB_URL works: all {len(queries_to_plan())} queries plan, insert "
                     f"rights present, no row-level security, {n} result rows so far.")


if __name__ == "__main__":
    raise SystemExit(main())
