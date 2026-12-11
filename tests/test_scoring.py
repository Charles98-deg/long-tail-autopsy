"""Scoring run (amendment item 4). Synthetic data only; no real outcome is read.
Every expected number below is worked out by hand from the rule it tests."""
from datetime import datetime, timedelta, timezone
from decimal import Decimal as D

import json

import pytest

from analysis import scoring as sc
from analysis.scoring import Check, Event, Pool
from scripts import score as runner

T0 = datetime(2026, 12, 10, 12, 0, tzinfo=timezone.utc)
HOURS = (1, 6, 24, 48, 72)


def pool(name, readings, l0="1000", t0="500", censor_at=None, selection_run_id=None):
    """readings: one entry per grid check, in order: (l, t), (l, t, t_status),
    'missed', 'pending', or None for a read with L and T both missing."""
    checks = {}
    for hours, r in zip(HOURS, readings):
        due = T0 + timedelta(hours=hours)
        if r in ("missed", "pending"):
            checks[hours] = Check(hours, r, due_at=due)
        elif r is None:
            checks[hours] = Check(hours, "read", None, None, "missing", "missing", due, due)
        else:
            l, t = r[0], r[1]
            status = r[2] if len(r) > 2 else "ok"
            checks[hours] = Check(hours, "read", D(str(l)), None if t is None else D(str(t)), "ok",
                                  status if t is not None else "missing", due, due + timedelta(minutes=1))
    return Pool(name, D(l0), D(t0), checks, censor_at, selection_run_id)


FLAT = [(1000, 500)] * 5


def event(i, treated, controls, w="0.9", grp="main", rank=1, dex="pumpswap", t0=T0, relaxed=None):
    run_id = t0.strftime("%Y-%m-%dT%H:%M:%SZ")
    for c in controls:
        c.selection_run_id = c.selection_run_id or run_id
    return Event(f"e{i}", treated, rank, dex, run_id, t0, D(w), grp, controls, relaxed or [])


# ------------------------------------------------------------ per-pool rules

def test_token_collapse_needs_both_on_the_same_check():
    p = pool("a", [(1000, 500), (150, 500), (150, 90), (100, 50), (100, 50)])
    assert sc.token_collapse(p) == (3, True)       # first check with both <= 20%
    assert sc.pool_drop(p) == (2, True)            # L alone falls at 6h


def test_exactly_twenty_percent_counts():
    p = pool("a", [(200, 100)] + [(200, 100)] * 4)
    assert sc.token_collapse(p) == (1, True)


def test_missed_check_then_valid_is_not_unknown():
    # Entry 1: a later valid check keeps the pool followed.
    p = pool("a", [(1000, 500), "missed", (900, 450), (900, 450), (900, 450)])
    assert sc.token_collapse(p) == (5, False)


def test_censored_at_last_check_with_both_valid():
    p = pool("a", [(1000, 500), (900, 450), (800, None), None, "missed"])
    assert sc.token_collapse(p) == (2, False)
    assert sc.pool_drop(p) == (3, False)           # L valid at 24h


def test_t_zero_rules():
    # Collector stores T = 0 with a still-liquid pool as zero_invalid: missing.
    p = pool("a", [(900, 0, "zero_invalid")] + [(900, 450)] * 4)
    assert sc.token_collapse(p) == (5, False)
    # Entry 3: T = 0 with L at or below 20% is stored ok and is a collapse...
    q = pool("b", [(1000, 500), (100, 0)] + [(100, 0)] * 3)
    assert sc.token_collapse(q) == (2, True)
    # ...and the sensitivity treats it as missing.
    assert sc.token_collapse(q, zero_as_missing=True) == (1, False)


def test_migration_unclassified_and_collapse():
    mig = pool("m", [(1000, 500), (100, 400)] + [(100, 400)] * 3)
    unc = pool("u", [(1000, 500), (100, None)] + [(100, None)] * 3)
    col = pool("c", [(1000, 500), (100, 50)] + [(100, 50)] * 3)
    none = pool("n", FLAT)
    assert [sc.drop_kind(p) for p in (mig, unc, col, none)] == ["migration", "unclassified", "collapse", None]


def test_control_censoring_drops_later_checks_and_is_not_unknown():
    censor = T0 + timedelta(hours=10)               # after the 6h check, before 24h
    c = pool("c", [(1000, 500), (1000, 500), (100, 50), (100, 50), (100, 50)], censor_at=censor)
    assert sc.token_collapse(c) == (2, False)
    assert sc.token_collapse(c, ignore_censoring=True) == (3, True)
    a = sc.arms([(pool("t", FLAT), [c])], sc.token_collapse)
    assert not sc.is_unknown(a.last_c, a.ev_c, a.cens_c).any()


# ------------------------------------------------------------ matched sets

def test_weighted_shares_hand_example():
    # Set 1: treated collapses at 24h; controls: one collapses, one flat (m = 2).
    # Set 2: treated flat; one flat control (m = 1).
    col = [(1000, 500), (1000, 500), (100, 50), (100, 50), (100, 50)]
    sets = [(pool("t1", col), [pool("c1", col), pool("c2", FLAT)]),
            (pool("t2", FLAT), [pool("c3", FLAT)])]
    r = sc.compare(sc.arms(sets, sc.token_collapse), n_boot=200)
    # Trending: 1 of 2. Controls: weight 0.5 collapsed of total 2 -> 0.25.
    assert r["trending_share"] == pytest.approx(0.5)
    assert r["control_share"] == pytest.approx(0.25)
    assert r["difference"] == pytest.approx(0.25)
    assert r["comparable_sets"] == 2 and r["sets_left_out"] == 0


def test_set_without_controls_is_left_out_with_its_rate():
    col = [(100, 50)] * 5
    sets = [(pool("t1", col), []), (pool("t2", FLAT), [pool("c", FLAT)])]
    r = sc.compare(sc.arms(sets, sc.token_collapse), n_boot=100)
    assert r["comparable_sets"] == 1 and r["sets_left_out"] == 1
    assert r["left_out_trending_collapse_rate"] == 1.0


def test_no_comparable_set_is_not_computed():
    r = sc.compare(sc.arms([(pool("t", FLAT), [])], sc.token_collapse))
    assert r["computed"] is False and "difference" not in r


def test_migration_share_weighted():
    mig = [(1000, 500), (100, 400), (100, 400), (100, 400), (100, 400)]
    col = [(1000, 500), (100, 50), (100, 50), (100, 50), (100, 50)]
    sets = [(pool("t1", mig), [pool("c1", col), pool("c2", mig)]),
            (pool("t2", col), [pool("c3", FLAT)])]
    m = sc.migration_share(sets)
    assert m["trending"] == pytest.approx(0.5)      # 1 migration of 2 drops
    assert m["control"] == pytest.approx(0.5)      # 0.5 of 1.0 weighted drops
    assert m["counts"]["control"]["drops"] == 2


def test_unknown_rates_and_label():
    lost = pool("x", [(1000, 500), "missed", "missed", "missed", "missed"])
    sets = [(lost, [pool("c", FLAT)]), (pool("t", FLAT), [pool("d", FLAT)])]
    u = sc.unknown_rates(sets)
    assert (u["trending"], u["control"]) == (0.5, 0.0)
    assert u["data_quality_limited"] is True


def test_bound_counts_unknown_as_collapsed_before_m():
    lost_control = pool("c", ["missed"] * 5)        # no counted check: m would be 0
    sets = [(pool("t", FLAT), [lost_control])]
    plain = sc.compare(sc.arms(sets, sc.token_collapse), n_boot=50)
    bound = sc.compare(sc.with_bound(sc.arms(sets, sc.token_collapse)), n_boot=50)
    assert plain["comparable_sets"] == 0
    assert bound["comparable_sets"] == 1 and bound["control_share"] == pytest.approx(1.0)


def test_24h_outcome_ignores_later_collapse():
    late = [(1000, 500)] * 3 + [(100, 50)] * 2
    sets = [(pool("t", late), [pool("c", FLAT)])]
    a = sc.at_24h(sc.arms(sets, sc.token_collapse))
    r = sc.compare(a, n_boot=50)
    assert r["trending_share"] == 0.0


@pytest.mark.parametrize("sets,lo,hi,want", [
    (99, 0.1, 0.2, "exploratory"), (100, 0.1, 0.2, "up"),
    (100, -0.2, -0.1, "down"), (100, -0.1, 0.1, "not_distinguishable"),
])
def test_claim_rule(sets, lo, hi, want):
    assert sc.claim({"computed": True, "comparable_sets": sets, "ci_low": lo, "ci_high": hi}) == want


# ------------------------------------------------------------ cohort and run

def test_primary_cohort_filters():
    late_t0 = datetime(2026, 12, 12, 0, 0, tzinfo=timezone.utc)
    evs = [event(1, pool("a", FLAT), [pool("c", FLAT)]),
           event(2, pool("b", FLAT), [], w="0.79"),
           event(3, pool("d", FLAT), [], grp="outside"),
           event(4, pool("e", FLAT), [], t0=late_t0)]
    assert [e.event_id for e in sc.primary_events(evs)] == ["e1"]


def test_score_end_to_end_on_synthetic_rows():
    ev, co, ch, runs = runner.synthetic_rows(seed=3, n_sets=24)
    report = sc.score(runner.build(ev, co, ch), runs, n_boot=200)
    assert report["claim"] == "exploratory"         # 24 sets is below 100
    assert "exploratory" in report["label"]
    assert len(report["secondary"]) == 3
    assert report["secondary"][1]["holm_p"] is None
    names = {s["name"] for s in report["sensitivities"]}
    assert {"unknown_as_collapsed_bound", "t_zero_as_missing", "w_at_least_0.5_relaxed_controls",
            "drop_events_after_a_gap_over_20_min", "all_pools_trending_arm_only"} <= names
    snap = sc.snapshot_sha256({"events": ev, "controls": co, "checks": ch})
    row = sc.result_row(report, snap, sc.RUN_START)
    assert row["matched_sets"] == report["primary"]["comparable_sets"]
    json.dumps(row, default=str)


def test_snapshot_is_stable_and_order_free():
    a = sc.snapshot_sha256({"x": [1, 2], "y": "z"})
    assert a == sc.snapshot_sha256({"y": "z", "x": [1, 2]})
    assert len(a) == 64


def test_row_columns_match_the_migration():
    import re
    from pathlib import Path
    sql = Path(__file__).resolve().parent.parent.joinpath(
        "supabase/migrations/20261211120000_result_figures.sql").read_text()
    added = set(re.findall(r"add column (\w+)", sql))
    base = {"id", "label", "trending_share", "control_share", "difference", "ci_low", "ci_high",
            "matched_sets", "snapshot_sha256", "scored_at"}
    ev, co, ch, runs = runner.synthetic_rows(n_sets=5)
    row = sc.result_row(sc.score(runner.build(ev, co, ch), runs, n_boot=20), "0" * 64, sc.RUN_START)
    assert set(row) | {"details"} == base | added


@pytest.mark.parametrize("now,ok", [
    (datetime(2026, 12, 15, 1, 14, 59, tzinfo=timezone.utc), False),
    (datetime(2026, 12, 15, 1, 15, tzinfo=timezone.utc), True),
    (datetime(2026, 12, 15, 6, 0, tzinfo=timezone.utc), True),
    (datetime(2026, 12, 15, 6, 0, 1, tzinfo=timezone.utc), False),
])
def test_run_window(now, ok):
    assert sc.in_run_window(now) is ok


def test_real_run_refused_outside_window(capsys):
    # Today is not 15 Dec 01:15-06:00 UTC, so the real path must stop at once.
    if sc.in_run_window(datetime.now(timezone.utc)):
        pytest.skip("inside the real scoring window")
    assert runner.main([]) == 2
    assert "Refused" in capsys.readouterr().err


def test_synthetic_rehearsal_runs():
    assert runner.main(["--synthetic"]) == 0
