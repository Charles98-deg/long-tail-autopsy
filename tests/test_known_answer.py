"""Known-answer tests: the estimator must recover planted effects (synthetic data)."""
import numpy as np

from analysis.estimator import (K, cluster_bootstrap_diff, counts,
                                km_cumulative_incidence, set_count_matrices,
                                unknown_as_collapsed)
from analysis.known_answer import run_scenario
from analysis.sim import simulate


def test_km_matches_hand_calculation():
    # 10 pools: 2 collapse at poll 2, 1 lost after poll 3, 1 collapses at poll 5, 6 survive
    last = np.array([2, 2, 3, 5] + [5] * 6)
    ev = np.array([True, True, False, True] + [False] * 6)
    c = counts(last, ev)
    # S(2) = 1 - 2/10 = 0.8 ; at poll 5 at risk = 10-2-1 = 7, 1 event -> *(1-1/7)
    expected = 1 - 0.8 * (1 - 1 / 7)
    assert abs(float(km_cumulative_incidence(c)) - expected) < 1e-12


def test_no_events_gives_zero_and_all_events_gives_one():
    assert km_cumulative_incidence(counts(np.full(5, K), np.zeros(5, bool))) == 0.0
    assert abs(km_cumulative_incidence(counts(np.full(5, 1), np.ones(5, bool))) - 1.0) < 1e-12


def test_unknown_as_collapsed_only_changes_lost_pools():
    last = np.array([1, 3, 5, 5]); ev = np.array([False, False, False, True])
    l2, e2 = unknown_as_collapsed(last, ev)
    assert list(e2) == [True, True, False, True]
    assert list(l2) == [2, 4, 5, 5]


def test_recovers_planted_effect_and_interval_is_sensible():
    st, lt, et, sc, lc, ec = simulate(400, 0.40, 0.55, seed=5)
    mt, mc = set_count_matrices(st, lt, et, sc, lc, ec, 400)
    est, lo, hi = cluster_bootstrap_diff(mt, mc, n_boot=1000, seed=1)
    assert lo < 0.15 < hi
    assert abs(est - 0.15) < 0.05
    assert lo > 0  # large sample: clearly nonzero


def test_calibration_null_and_planted():
    # Small run for CI speed; the full run is `python -m analysis.known_answer`.
    null = run_scenario(110, 0.40, 0.40, reps=120, n_boot=400, seed0=7000)
    assert null["reject"] <= 0.13          # nominal 0.05, wide tolerance at 120 reps
    assert abs(null["bias"]) < 0.02
    eff = run_scenario(110, 0.40, 0.55, reps=120, n_boot=400, seed0=8000)
    assert 0.85 <= eff["coverage"] <= 1.0
    assert abs(eff["bias"]) < 0.02
    assert eff["reject"] > 0.55             # power near 0.78 at +15 points


def test_informative_loss_makes_censoring_estimate_biased_low_bounds_bracket_truth():
    r = run_scenario(110, 0.40, 0.55, p_lost=0.10, informative=True,
                     reps=60, n_boot=100, seed0=9000)
    assert r["control_arm_censor_loss"] < r["truth_control_arm"] - 0.02
    assert r["control_arm_loss_as_collapsed"] > r["control_arm_censor_loss"]
    assert r["control_arm_censor_loss"] < r["truth_control_arm"] < r["control_arm_loss_as_collapsed"] + 0.03
