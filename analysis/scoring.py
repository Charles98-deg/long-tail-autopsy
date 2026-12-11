"""The single scoring run (amendment item 4): from stored checks to the answer.

This module only turns stored rows into the figures the method asks for. It
reads no database and calls no API; `scripts/score.py` loads the rows and
writes the result. The statistics come from `analysis/estimator.py` and
`analysis/identification.py`, frozen with the `analysis-freeze` tag; nothing
there is changed here.

Rules implemented, each with its source (L = line of docs/METHODOLOGY.md v0.4,
item = docs/METHODOLOGY_AMENDMENT_2026-12-07.md, Entry = v0.5 draft entries
adopted by item 28):

- Primary cohort: scheduled events, group "main" (created after S, L85, item
  19), w >= 0.8 (L87), t0 inside the entry window (item 2), primary controls.
- Valid L: the check was read and L came back (`l_status` "ok"); 0 is a value.
- Valid T: `t_status` "ok". The collector already stores T = 0 with the pool
  still above 20% as "zero_invalid" (L45), and T = 0 with the pool at or below
  20% as "ok" (Entry 3).
- Token collapse (L40, Entry 3): first counted check with valid L and T where
  L <= 0.2 L(t0) and T <= 0.2 T(t0). Otherwise censored at the last counted
  check with both valid (Entry 1, item 28).
- Pool drop (L39): first counted check with valid L where L <= 0.2 L(t0);
  otherwise censored at the last valid L (item 28).
- Control censoring (item 11): a control's counted checks are the ones taken
  before the run that censored it started.
- Migration and unclassified (item 28).
- Weights, comparable sets, 5,000 resamples, seed 20261215 (item 23).
- Unknown and the 15% label (L132, item 24); the bound (L132) is applied to
  every pool before m and comparable sets are decided (item 24).
- Claim rule: 100 comparable sets and an interval that excludes zero (item 5).
- 24h outcome (L119, item 32) and the Holm family of three (item 25, 32).
  L122 and L123 need pool balances, which are kept only inside the stored raw
  responses; reading them back is not built, so both are "not computed" and
  count as p = 1 (item 32).
- Sensitivities of items 11, 18, 26, Entry 3, L145, L146, L149, L150.
- Dose-response by rank (L152, item 30).
"""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Callable, Iterable

import numpy as np

from analysis.estimator import (K, POLL_HOURS, bootstrap_diffs, comparable_sets,
                                holm, km_cumulative_incidence, p_from_resamples,
                                set_count_matrices, unknown_as_collapsed,
                                within_polls)
from analysis.identification import dose_response

THRESHOLD = Decimal("0.2")          # L39, L40: a fall of at least 80%
W_PRIMARY = Decimal("0.8")          # L87
W_RELAXED = Decimal("0.5")          # item 26
MIN_SETS = 100                      # item 5
UNKNOWN_LIMIT = 0.15                # L132, item 24
N_BOOT = 5000                       # item 23
SEED = 20261215                     # item 23
ENTRY_END = datetime(2026, 12, 11, 23, 59, 59, tzinfo=timezone.utc)  # item 2
RUN_START = datetime(2026, 12, 15, 1, 15, tzinfo=timezone.utc)       # item 4
RUN_END = datetime(2026, 12, 15, 6, 0, tzinfo=timezone.utc)          # item 4
GAP_LIMIT = timedelta(minutes=20)   # item 26 (L150)
LATE_LIMITS = (15, 30, 60)          # L146, minutes


# ---------------------------------------------------------------- input rows

@dataclass(frozen=True)
class Check:
    offset_h: int
    state: str                       # pending / read / missed
    l: Decimal | None = None
    t: Decimal | None = None
    l_status: str | None = None      # ok / missing
    t_status: str | None = None      # ok / missing / zero_invalid
    due_at: datetime | None = None
    taken_at: datetime | None = None


@dataclass
class Pool:
    pool: str
    l0: Decimal
    t0: Decimal
    checks: dict[int, Check] = field(default_factory=dict)  # by offset_h
    censor_at: datetime | None = None     # start of the run that censored it
    selection_run_id: str | None = None   # controls only


@dataclass
class Event:
    event_id: str
    treated: Pool
    rank: int
    dex_id: str | None
    run_id: str
    t0: datetime
    w: Decimal
    grp: str                               # main / outside
    primary: list[Pool] = field(default_factory=list)
    relaxed: list[Pool] = field(default_factory=list)


def run_time(run_id: str) -> datetime:
    """A run id is its start time in UTC (item 17)."""
    return datetime.strptime(run_id, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)


# ------------------------------------------------------------- per-pool rules

def counted(pool: Pool, ignore_censoring: bool = False) -> list[tuple[int, Check]]:
    """Grid index (1..5) and check, for checks that were read and count."""
    out = []
    for k, hours in enumerate(POLL_HOURS, start=1):
        c = pool.checks.get(hours)
        if c is None or c.state != "read":
            continue
        if not ignore_censoring and pool.censor_at is not None:
            if c.taken_at is None or c.taken_at >= pool.censor_at:
                continue
        out.append((k, c))
    return out


def valid_l(c: Check) -> bool:
    return c.l_status == "ok" and c.l is not None


def valid_t(c: Check, zero_as_missing: bool = False) -> bool:
    if c.t_status != "ok" or c.t is None:
        return False
    return not (zero_as_missing and c.t == 0)


def low_l(pool: Pool, c: Check) -> bool:
    return c.l <= THRESHOLD * pool.l0


def token_collapse(pool: Pool, zero_as_missing: bool = False,
                   ignore_censoring: bool = False) -> tuple[int, bool]:
    """Primary outcome (L40, Entry 1, Entry 3): (last_k, event)."""
    last = 0
    for k, c in counted(pool, ignore_censoring):
        if not (valid_l(c) and valid_t(c, zero_as_missing)):
            continue
        last = k
        if low_l(pool, c) and c.t <= THRESHOLD * pool.t0:
            return k, True
    return last, False


def pool_drop(pool: Pool, ignore_censoring: bool = False) -> tuple[int, bool]:
    """L39, censored at the last valid L (item 28): (last_k, event)."""
    last = 0
    for k, c in counted(pool, ignore_censoring):
        if not valid_l(c):
            continue
        last = k
        if low_l(pool, c):
            return k, True
    return last, False


def drop_kind(pool: Pool) -> str | None:
    """Item 28 for a pool with a counted pool drop: 'collapse', 'migration',
    'unclassified' or 'other' (T missing at some low checks and at or below 20%
    of T(t0) at the others, without a same-check collapse). None: no drop."""
    if not pool_drop(pool)[1]:
        return None
    if token_collapse(pool)[1]:
        return "collapse"
    low = [c for _, c in counted(pool) if valid_l(c) and low_l(pool, c)]
    if any(valid_t(c) and c.t > THRESHOLD * pool.t0 for c in low):
        return "migration"
    if all(not valid_t(c) for c in low):
        return "unclassified"
    return "other"


# ------------------------------------------------------------- set arrays

Outcome = Callable[[Pool], tuple[int, bool]]


@dataclass
class Arms:
    """One outcome on one list of matched sets, in the shape the estimator takes."""
    set_t: np.ndarray
    last_t: np.ndarray
    ev_t: np.ndarray
    cens_t: np.ndarray
    set_c: np.ndarray
    last_c: np.ndarray
    ev_c: np.ndarray
    cens_c: np.ndarray       # control censored by item 11 (never Unknown)
    n_sets: int


def arms(sets: list[tuple[Pool, list[Pool]]], outcome: Outcome) -> Arms:
    st, lt, et, ct, sc, lc, ec, cc = [], [], [], [], [], [], [], []
    for s, (treated, controls) in enumerate(sets):
        k, e = outcome(treated)
        st.append(s); lt.append(k); et.append(e); ct.append(False)
        for c in controls:
            k, e = outcome(c)
            sc.append(s); lc.append(k); ec.append(e); cc.append(c.censor_at is not None)
    return Arms(np.array(st, dtype=int), np.array(lt, dtype=int), np.array(et, dtype=bool),
                np.array(ct, dtype=bool), np.array(sc, dtype=int), np.array(lc, dtype=int),
                np.array(ec, dtype=bool), np.array(cc, dtype=bool), len(sets))


def with_bound(a: Arms) -> Arms:
    """L132 bound: Unknown pools count as collapsed at their next poll (item 24)."""
    lt, et = unknown_as_collapsed(a.last_t, a.ev_t)
    lc, ec = unknown_as_collapsed(a.last_c, a.ev_c, a.cens_c)
    return Arms(a.set_t, lt, et, a.cens_t, a.set_c, lc, ec, a.cens_c, a.n_sets)


def at_24h(a: Arms) -> Arms:
    """L119 and item 32: the outcome as it stood at the 24h check."""
    lt, et = within_polls(a.last_t, a.ev_t, 3)
    lc, ec = within_polls(a.last_c, a.ev_c, 3)
    return Arms(a.set_t, lt, et, a.cens_t, a.set_c, lc, ec, a.cens_c, a.n_sets)


def is_unknown(last_k: np.ndarray, event: np.ndarray, censored: np.ndarray) -> np.ndarray:
    """Item 24: last counted check before 72h, no collapse, not censored."""
    return (last_k < K) & ~event & ~censored


def compare(a: Arms, n_boot: int = N_BOOT, seed: int = SEED) -> dict:
    """Weighted 72h shares, their difference, interval and p-value (item 23)."""
    if a.n_sets == 0:
        return {"comparable_sets": 0, "sets_left_out": 0, "computed": False}
    mt, mc = set_count_matrices(a.set_t, a.last_t, a.ev_t, a.set_c, a.last_c, a.ev_c, a.n_sets)
    kt, kc, left_out = comparable_sets(mt, mc)
    keep = (mt.sum(1) > 0) & (mc.sum(1) > 0)
    # Item 23: sets left out are counted, with their trending-arm collapse rate.
    left_ids = np.flatnonzero(~keep)
    left_events = a.ev_t[np.isin(a.set_t, left_ids)]
    out = {
        "comparable_sets": int(keep.sum()),
        "sets_left_out": int(left_out),
        "left_out_trending_collapse_rate": float(left_events.mean()) if left_events.size else None,
        "computed": bool(keep.any()),
    }
    if not keep.any():
        return out
    trending = float(km_cumulative_incidence(kt.sum(0)))
    control = float(km_cumulative_incidence(kc.sum(0)))
    diffs = bootstrap_diffs(mt, mc, n_boot, seed)
    lo, hi = np.quantile(diffs, [0.025, 0.975])
    out.update({
        "trending_share": trending,
        "control_share": control,
        "difference": trending - control,
        "ci_low": float(lo),
        "ci_high": float(hi),
        "p_value": p_from_resamples(diffs),
    })
    return out


def migration_share(sets: list[tuple[Pool, list[Pool]]]) -> dict:
    """Item 28: weighted migrations over weighted counted pool drops, per arm,
    using the pool-drop outcome's comparable sets and weights (item 23)."""
    out = {}
    tw = {"migration": 0.0, "drops": 0.0}
    cw = {"migration": 0.0, "drops": 0.0}
    raw = {arm: {"drops": 0, "migration": 0, "collapse": 0, "unclassified": 0, "other": 0}
           for arm in ("trending", "control")}
    for treated, controls in sets:
        kt, _ = pool_drop(treated)
        read_controls = [c for c in controls if pool_drop(c)[0] >= 1]
        if kt < 1 or not read_controls:
            continue  # not comparable for the pool-drop outcome
        m = len(read_controls)
        for pool, weight, acc, arm in [(treated, 1.0, tw, "trending")] + \
                [(c, 1.0 / m, cw, "control") for c in read_controls]:
            kind = drop_kind(pool)
            if kind is None:
                continue
            acc["drops"] += weight
            raw[arm]["drops"] += 1
            raw[arm][kind] += 1
            if kind == "migration":
                acc["migration"] += weight
    out["trending"] = tw["migration"] / tw["drops"] if tw["drops"] else None
    out["control"] = cw["migration"] / cw["drops"] if cw["drops"] else None
    out["counts"] = raw
    return out


# ------------------------------------------------------------- cohort choices

def in_window(e: Event) -> bool:
    return e.t0 <= ENTRY_END


def primary_sets(events: Iterable[Event]) -> list[tuple[Pool, list[Pool]]]:
    return [(e.treated, e.primary) for e in events
            if e.grp == "main" and e.w >= W_PRIMARY and in_window(e)]


def primary_events(events: Iterable[Event]) -> list[Event]:
    return [e for e in events if e.grp == "main" and e.w >= W_PRIMARY and in_window(e)]


def unknown_rates(sets: list[tuple[Pool, list[Pool]]]) -> dict:
    """Item 24: unweighted, per arm, over all pools of the cohort's events."""
    a = arms(sets, token_collapse)
    ut = is_unknown(a.last_t, a.ev_t, a.cens_t)
    uc = is_unknown(a.last_c, a.ev_c, a.cens_c)
    t_share = float(ut.mean()) if ut.size else None
    c_share = float(uc.mean()) if uc.size else None
    limited = any(s is not None and s > UNKNOWN_LIMIT for s in (t_share, c_share))
    return {"trending": t_share, "control": c_share,
            "trending_pools": int(ut.size), "control_pools": int(uc.size),
            "trending_unknown": int(ut.sum()), "control_unknown": int(uc.sum()),
            "data_quality_limited": limited}


def claim(result: dict) -> str:
    """Item 5. 'up' / 'down' only with 100 comparable sets and a range clear of 0."""
    if not result.get("computed") or result["comparable_sets"] < MIN_SETS:
        return "exploratory"
    if result["ci_low"] > 0:
        return "up"
    if result["ci_high"] < 0:
        return "down"
    return "not_distinguishable"


def label(result: dict, unknown: dict) -> str:
    base = "Main group: 24h top 40, w >= 0.8, entries 8 to 11 Dec 2026, one window, not replicated"
    tags = []
    if claim(result) == "exploratory":
        tags.append(f"exploratory, fewer than {MIN_SETS} matched sets")
    if unknown["data_quality_limited"]:
        tags.append("data-quality limited")
    return base + (f" ({'; '.join(tags)})" if tags else "")


# ------------------------------------------------------------- sensitivities

def late_minutes(pool: Pool) -> float:
    worst = 0.0
    for _, c in counted(pool):
        if c.due_at is not None and c.taken_at is not None:
            worst = max(worst, (c.taken_at - c.due_at).total_seconds() / 60)
    return worst


def entry_gaps(events: list[Event], full_runs: list[str]) -> dict[str, timedelta | None]:
    """Item 26 (L150): time from the previous run with all 15 list pages read
    to the run that made the event. None when there is no earlier such run."""
    times = sorted(run_time(r) for r in full_runs)
    out = {}
    for e in events:
        start = run_time(e.run_id)
        earlier = [t for t in times if t < start]
        out[e.event_id] = start - earlier[-1] if earlier else None
    return out


def sensitivities(events: list[Event], full_runs: list[str] | None,
                  n_boot: int = N_BOOT, seed: int = SEED) -> list[dict]:
    main = primary_events(events)
    out = []

    def add(name, sets, outcome=token_collapse, transform=None, note=None):
        a = arms(sets, outcome)
        if transform:
            a = transform(a)
        r = compare(a, n_boot, seed)
        r.update({"name": name})
        if note:
            r["note"] = note
        out.append(r)

    base = [(e.treated, e.primary) for e in main]
    add("unknown_as_collapsed_bound", base, transform=with_bound)
    add("t_zero_as_missing", base, outcome=lambda p: token_collapse(p, zero_as_missing=True))
    add("censored_controls_followed_to_72h", base,
        outcome=lambda p: token_collapse(p, ignore_censoring=True))
    relaxed = [(e.treated, e.relaxed) for e in events
               if e.grp == "main" and e.w >= W_RELAXED and in_window(e)]
    add("w_at_least_0.5_relaxed_controls", relaxed)
    repeated = [(e.treated, e.primary) for e in main
                if all(c.selection_run_id == e.run_id for c in e.primary)]
    add("drop_sets_with_repeated_selection", repeated)
    for minutes in LATE_LIMITS:
        kept = [(e.treated, e.primary) for e in main
                if max([late_minutes(p) for p in [e.treated, *e.primary]]) <= minutes]
        add(f"drop_sets_with_a_check_over_{minutes}_min_late", kept)
    if main:
        cut = float(np.quantile([float(e.treated.l0) for e in main], 0.99))
        add("drop_top_1pct_entry_liquidity",
            [(e.treated, e.primary) for e in main if float(e.treated.l0) <= cut],
            note="sets whose trending pool's L(t0) is above the 99th percentile of trending L(t0)")
    for dex in sorted({e.dex_id or "unknown" for e in main}):
        add(f"drop_dex_{dex}", [(e.treated, e.primary) for e in main if (e.dex_id or "unknown") != dex])
    if full_runs is not None:
        gaps = entry_gaps(main, full_runs)
        add("drop_events_after_a_gap_over_20_min",
            [(e.treated, e.primary) for e in main
             if gaps[e.event_id] is not None and gaps[e.event_id] <= GAP_LIMIT],
            note="gap from the previous run with all 15 list pages read; events with no earlier such run are dropped")
    # L145, item 26: all pools, trending arm only.
    every = [e for e in events if in_window(e)]
    a = arms([(e.treated, []) for e in every], token_collapse)
    from analysis.estimator import counts as grid_counts
    share = float(km_cumulative_incidence(grid_counts(a.last_t, a.ev_t))) if every else None
    out.append({"name": "all_pools_trending_arm_only", "trending_share": share,
                "trending_pools": len(every)})
    out.append({"name": "screened_controls", "computed": False,
                "note": "not done: 1h transaction counts are not in the tables the scoring run reads"})
    out.append({"name": "placebo_pre_t0", "computed": False, "note": "not run (item 22)"})
    return out


# ------------------------------------------------------------- the whole run

def snapshot_sha256(rows: dict) -> str:
    """Fingerprint of the scored input (L160): sorted, canonical JSON."""
    text = json.dumps(rows, sort_keys=True, separators=(",", ":"), default=str)
    return hashlib.sha256(text.encode()).hexdigest()


def score(events: list[Event], full_runs: list[str] | None = None,
          n_boot: int = N_BOOT, seed: int = SEED) -> dict:
    main = primary_events(events)
    sets = [(e.treated, e.primary) for e in main]

    primary_arms = arms(sets, token_collapse)
    primary = compare(primary_arms, n_boot, seed)
    drop = compare(arms(sets, pool_drop), n_boot, seed)
    day = compare(at_24h(primary_arms), n_boot, seed)
    unknown = unknown_rates(sets)

    # Item 25: the Holm family of three; L122 and L123 are not computed.
    p24 = day.get("p_value")
    adjusted = holm([p24, None, None])
    secondary = [
        {"name": "token_collapse_24h", **day, "holm_p": adjusted[0]},
        {"name": "quote_amount_fall_80pct", "computed": False, "holm_p": None,
         "note": "not computed: pool balances are kept only in the stored raw responses"},
        {"name": "reserve_product_fall_80pct", "computed": False, "holm_p": None,
         "note": "not computed: pool balances are kept only in the stored raw responses"},
    ]

    # L152, item 30: collapse against rank among trending pools of the cohort.
    if len(main) >= 3 and len({e.rank for e in main}) > 1:
        slope, lo, hi = dose_response([e.rank for e in main],
                                      [token_collapse(e.treated)[1] for e in main],
                                      n_boot=2000, seed=seed)
        dose = {"slope_per_sd_of_rank": slope, "ci_low": lo, "ci_high": hi, "pools": len(main)}
    else:
        dose = {"computed": False, "note": "fewer than 3 pools or one rank only"}

    # Entry 3: how many counted collapses had T = 0.
    zero_t = 0
    for p in [x for t, cs in sets for x in [t, *cs]]:
        k, e = token_collapse(p)
        if e and dict(counted(p))[k].t == 0:
            zero_t += 1

    controls_per_set = {}
    for _, cs in sets:
        controls_per_set[len(cs)] = controls_per_set.get(len(cs), 0) + 1

    return {
        "label": label(primary, unknown),
        "claim": claim(primary),
        "primary": primary,
        "pool_drop": drop,
        "migration_share": migration_share(sets),
        "unknown": unknown,
        "secondary": secondary,
        "dose_response": dose,
        "sensitivities": sensitivities(events, full_runs, n_boot, seed),
        "counts": {
            "events_in_window": sum(1 for e in events if in_window(e)),
            "primary_events": len(main),
            "primary_controls": sum(len(cs) for _, cs in sets),
            "controls_per_set": {str(k): v for k, v in sorted(controls_per_set.items())},
            "collapses_with_t_zero": zero_t,
            "missed_checks_pooled": sum(
                1 for t, cs in sets for p in [t, *cs] for c in p.checks.values() if c.state == "missed"),
        },
        "method": {"resamples": n_boot, "seed": seed, "threshold": str(THRESHOLD),
                   "min_sets_for_claim": MIN_SETS, "unknown_limit": UNKNOWN_LIMIT},
    }


def result_row(report: dict, snapshot: str, scored_at: datetime) -> dict:
    """The one public row (contract `result_v`)."""
    p, d, m, u = report["primary"], report["pool_drop"], report["migration_share"], report["unknown"]
    return {
        "id": 1,
        "label": report["label"],
        "trending_share": p.get("trending_share"),
        "control_share": p.get("control_share"),
        "difference": p.get("difference"),
        "ci_low": p.get("ci_low"),
        "ci_high": p.get("ci_high"),
        "matched_sets": p["comparable_sets"],
        "snapshot_sha256": snapshot,
        "scored_at": scored_at.isoformat(),
        "claim": report["claim"],
        "sets_left_out": p["sets_left_out"],
        "trending_pools": u["trending_pools"],
        "control_pools": u["control_pools"],
        "trending_unknown_share": u["trending"],
        "control_unknown_share": u["control"],
        "data_quality_limited": u["data_quality_limited"],
        "pool_drop_trending_share": d.get("trending_share"),
        "pool_drop_control_share": d.get("control_share"),
        "pool_drop_difference": d.get("difference"),
        "pool_drop_ci_low": d.get("ci_low"),
        "pool_drop_ci_high": d.get("ci_high"),
        "migration_share_trending": m["trending"],
        "migration_share_control": m["control"],
    }


def in_run_window(now: datetime) -> bool:
    return RUN_START <= now <= RUN_END
