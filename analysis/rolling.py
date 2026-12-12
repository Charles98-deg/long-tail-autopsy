"""Rolling rules v1 (docs/METHODOLOGY_AMENDMENT_2026-12-12_ROLLING.md): coin results
and the daily scoreboard, from stored rows.

Reads no database and calls no API; `scripts/rolling_publish.py` loads the rows
and writes the public tables. Per-pool rules come from `analysis/scoring.py` and
the statistics from `analysis/estimator.py`, both frozen; nothing there changes.

- Item 7: a coin result for every event whose own and primary lookalikes'
  checks are all taken or missed. Window-1 events only once the window-1 result
  row is public (`w1_open`); window 2 as each event finishes.
- Items 9 to 13: the scoreboard over finished rolling-study primary sets, and
  the three fixed checks with Lan-DeMets O'Brien-Fleming boundaries.
"""
from __future__ import annotations

from datetime import datetime, timezone

import numpy as np

from analysis.estimator import POLL_HOURS, bootstrap_diffs, set_count_matrices
from analysis.scoring import (N_BOOT, SEED, UNKNOWN_LIMIT, W_PRIMARY, Event, Pool, arms,
                              compare, drop_kind, in_window, pool_drop, token_collapse,
                              unknown_rates)

W2_START = datetime(2026, 12, 15, 1, 15, tzinfo=timezone.utc)   # item 4
W2_END = datetime(2026, 12, 27, 23, 59, 59, tzinfo=timezone.utc)
TOO_EARLY = 30                                                  # item 13
LOOKS = (74, 111, 148)                                          # item 11
BOUNDS_Z = (2.963, 2.362, 2.018)                                # item 12
LEVELS = (0.99695, 0.98182, 0.95641)                            # item 12

STATUS_WORDS = {
    "collapse": "Coin's money fell 80% or more",
    "migration": "Pool fell 80% or more, coin's money held",
    "drop_unclear": "Pool fell 80% or more, coin-wide unclear",
    "no_drop": "No 80% drop seen",
    "censored": "Stopped: it trended",
    "not_enough_data": "Not enough data",
}


def window_of(e: Event) -> int | None:
    if in_window(e):
        return 1
    if W2_START <= e.t0 <= W2_END:
        return 2
    return None


def finished(e: Event) -> bool:
    """Item 7: no check of the coin or its primary lookalikes is still waiting."""
    for p in [e.treated, *e.primary]:
        if len(p.checks) < len(POLL_HOURS):
            return False
        if any(c.state == "pending" for c in p.checks.values()):
            return False
    return True


def pool_status(p: Pool, control: bool) -> tuple[str, int | None]:
    """Item 7 status and the check (hours) where it was first seen."""
    k, collapsed = token_collapse(p)
    if collapsed:
        return "collapse", POLL_HOURS[k - 1]
    kind = drop_kind(p)
    if kind is not None:
        kd, _ = pool_drop(p)
        return ("migration" if kind == "migration" else "drop_unclear"), POLL_HOURS[kd - 1]
    if control and p.censor_at is not None:
        return "censored", None
    if k == len(POLL_HOURS):
        return "no_drop", None
    return "not_enough_data", None


def _readings(p: Pool) -> dict:
    out = {}
    for h in POLL_HOURS:
        c = p.checks.get(h)
        ok = c is not None and c.state == "read" and c.l_status == "ok" and c.l is not None
        out[f"l_{h}h"] = str(c.l) if ok else None
    return out


def coin_rows(events: list[Event], w1_open: bool) -> list[dict]:
    """Rows for public.coin_results. Window 1 is never touched unless w1_open."""
    rows = []
    for e in events:
        w = window_of(e)
        if w is None or (w == 1 and not w1_open) or not finished(e):
            continue
        for role, p in [("trending", e.treated)] + [("lookalike", c) for c in e.primary]:
            code, at = pool_status(p, role == "lookalike")
            rows.append({"event_id": e.event_id, "study_window": w, "role": role, "pool": p.pool,
                         "t0": e.t0.isoformat(), "grp": e.grp, "l0": str(p.l0),
                         **_readings(p), "status": code, "status_words": STATUS_WORDS[code],
                         "status_at_h": at})
    return rows


def rolling_sets(events: list[Event]) -> list[Event]:
    """Item 9: rolling-study primary sets whose coin result is out, in t0 order."""
    keep = [e for e in events if window_of(e) == 2 and e.grp == "main"
            and e.w >= W_PRIMARY and finished(e)]
    return sorted(keep, key=lambda e: (e.t0, e.event_id))


def _comparable(e: Event) -> bool:
    return token_collapse(e.treated)[0] >= 1 and any(token_collapse(c)[0] >= 1 for c in e.primary)


def sequential_checks(sets: list[Event], n_boot: int = N_BOOT, seed: int = SEED) -> list[dict]:
    """Items 11 and 12: each check on the first N comparable sets in t0 order."""
    comparable = [e for e in sets if _comparable(e)]
    out = []
    for i, (n, z, level) in enumerate(zip(LOOKS, BOUNDS_Z, LEVELS), start=1):
        if len(comparable) < n:
            out.append({"check": i, "sets": n, "made": False})
            break
        first = comparable[:n]
        a = arms([(e.treated, e.primary) for e in first], token_collapse)
        mt, mc = set_count_matrices(a.set_t, a.last_t, a.ev_t, a.set_c, a.last_c, a.ev_c, a.n_sets)
        diffs = bootstrap_diffs(mt, mc, n_boot, seed)
        lo, hi = np.quantile(diffs, [(1 - level) / 2, (1 + level) / 2])
        answer = "more_often" if lo > 0 else "less_often" if hi < 0 else None
        out.append({"check": i, "sets": n, "made": True, "z": z, "level": level,
                    "low": float(lo), "high": float(hi), "answer": answer,
                    "last_t0": first[-1].t0.isoformat()})
        if answer:
            break
    return out


def scoreboard(events: list[Event], day: str, n_boot: int = N_BOOT, seed: int = SEED) -> dict:
    """Item 9 row for public.scoreboard_rows (daily, never edited)."""
    sets = rolling_sets(events)
    pairs = [(e.treated, e.primary) for e in sets]
    desc = compare(arms(pairs, token_collapse), n_boot, seed) if pairs else {"comparable_sets": 0, "computed": False}
    unknown = unknown_rates(pairs) if pairs else {"trending": None, "control": None, "data_quality_limited": False}
    checks = sequential_checks(sets, n_boot, seed)
    crossed = next((c for c in checks if c.get("answer")), None)
    made = [c for c in checks if c["made"]]
    n = desc.get("comparable_sets", 0)
    if crossed:
        label = "answer"
    elif len(made) == len(LOOKS):
        label = "no_difference_shown"
    elif n < TOO_EARLY:
        label = "too_early"
    else:
        label = "early_read"
    next_check = None if crossed or len(made) == len(LOOKS) else LOOKS[len(made)]
    return {
        "day": day,
        "finished_sets": len(sets),
        "comparable_sets": n,
        "trending_share": desc.get("trending_share"),
        "control_share": desc.get("control_share"),
        "difference": desc.get("difference"),
        "ci_low": desc.get("ci_low"),
        "ci_high": desc.get("ci_high"),
        "trending_unknown_share": unknown.get("trending"),
        "control_unknown_share": unknown.get("control"),
        "data_quality_limited": bool(unknown.get("data_quality_limited")),
        "label": label,
        "next_check_sets": next_check,
        "answer": crossed["answer"] if crossed else None,
        "answer_check": crossed["check"] if crossed else None,
        "checks": checks,
        "unknown_limit": UNKNOWN_LIMIT,
    }
