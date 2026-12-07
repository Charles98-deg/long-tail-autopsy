"""Matched-set weighting: treated pool weighs 1, each of its m controls 1/m,
sets with no control are left out. Synthetic data only; numbers worked by hand."""
import numpy as np
import pytest

from analysis.estimator import (K, cluster_bootstrap_diff, comparable_sets,
                                counts, difference, km_cumulative_incidence,
                                set_count_matrices, unknown_as_collapsed)
from analysis.sim import simulate, simulate_varying_m


def build(treated, controls):
    """treated: [(last_k, event)] per set; controls: list of lists, per set."""
    st = np.arange(len(treated))
    lt = np.array([k for k, _ in treated])
    et = np.array([e for _, e in treated], dtype=bool)
    sc = np.array([s for s, cs in enumerate(controls) for _ in cs], dtype=int)
    lc = np.array([k for cs in controls for k, _ in cs], dtype=int)
    ec = np.array([e for cs in controls for _, e in cs], dtype=bool)
    return st, lt, et, sc, lc, ec


HAND = build([(2, True), (K, False), (K, False)],
             [[(K, False)], [(1, True), (1, True), (K, False)], []])


def test_weighted_hand_example():
    mt, mc = set_count_matrices(*HAND, 3)
    kt, _, n_no_control = comparable_sets(mt, mc)
    assert (len(kt), n_no_control) == (2, 1)
    est, _, _ = cluster_bootstrap_diff(mt, mc, n_boot=50)
    # treated 1 of 2 = 0.5; control (2/3 events of weight 2) = 1/3
    assert est == pytest.approx(1 / 6, abs=1e-12)
    # the old pooled, unweighted figure has the opposite sign
    old = difference(counts(HAND[1], HAND[2]), counts(HAND[4], HAND[5]))
    assert old == pytest.approx(-1 / 6, abs=1e-12)


def test_censoring_with_fractional_weights():
    data = build([(K, False), (K, False)], [[(1, False), (3, True)], [(K, False)]])
    _, mc = set_count_matrices(*data, 2)
    # at poll 3 the weighted risk set is 1.5 with 0.5 events
    assert km_cumulative_incidence(mc.sum(0)) == pytest.approx(1 / 3, abs=1e-12)


def test_sets_without_controls_change_nothing():
    mt, mc = set_count_matrices(*simulate(60, 0.4, 0.55, seed=3), 60)
    extra_t = np.vstack([mt, mt[:5]])
    extra_c = np.vstack([mc, np.zeros((5, 2 * K))])
    assert (cluster_bootstrap_diff(mt, mc, n_boot=200, seed=1)
            == cluster_bootstrap_diff(extra_t, extra_c, n_boot=200, seed=1))


@pytest.mark.parametrize("n_sets", [0, 3])
def test_no_comparable_set_is_refused(n_sets):
    mt = np.zeros((n_sets, 2 * K))
    with pytest.raises(ValueError, match="no comparable"):
        cluster_bootstrap_diff(mt, np.zeros((n_sets, 2 * K)), n_boot=10)


@pytest.mark.parametrize("set_id_t", [[0], [0, 0, 1]])
def test_each_set_needs_exactly_one_treated_pool(set_id_t):
    n = len(set_id_t)
    with pytest.raises(ValueError, match="exactly one treated"):
        set_count_matrices(np.array(set_id_t), np.full(n, K), np.zeros(n, bool),
                           np.array([0, 1]), np.array([K, K]),
                           np.zeros(2, bool), 2)


@pytest.mark.parametrize("seed", [11, 12, 13])
def test_planted_effect_when_control_count_tracks_risk(seed):
    """m = 0..3 and hazard rises with m. Truth over comparable sets is +0.15;
    pooling without weights is expected to give about +0.033."""
    data = simulate_varying_m(4000, {0: 0.2, 1: 0.2, 2: 0.4, 3: 0.6}, 0.15,
                              seed=seed)
    mt, mc = set_count_matrices(*data, 4000)
    est, _, _ = cluster_bootstrap_diff(mt, mc, n_boot=10)
    old = difference(counts(data[1], data[2]), counts(data[4], data[5]))
    assert abs(est - 0.15) < 0.04
    assert abs(old - 0.0333) < 0.04


def test_control_with_no_reading_takes_no_weight():
    """A control censored before +1h (last_k = 0) is not one of the m."""
    data = build([(K, False)], [[(0, False), (2, True)]])
    _, mc = set_count_matrices(*data, 1)
    assert mc.sum() == pytest.approx(1.0)


def test_set_needs_a_reading_in_both_arms():
    data = build([(0, False), (K, False), (K, False)],
                 [[(K, False)], [(0, False)], [(K, False)]])
    kt, kc, left_out = comparable_sets(*set_count_matrices(*data, 3))
    assert (len(kt), len(kc), left_out) == (1, 1, 2)


@pytest.mark.parametrize("last_k", [-1, K + 1])
def test_impossible_poll_index_is_refused(last_k):
    with pytest.raises(ValueError, match="poll index"):
        set_count_matrices(*build([(last_k, False)], [[(K, False)]]), 1)


def test_control_of_an_unknown_set_is_refused():
    with pytest.raises(ValueError, match="set id"):
        set_count_matrices(np.array([0]), np.array([K]), np.array([False]),
                           np.array([1]), np.array([K]), np.array([False]), 1)


def test_list_censored_pool_is_not_counted_as_collapsed():
    last_k, event = np.array([2, 2]), np.array([False, False])
    k, e = unknown_as_collapsed(last_k, event, np.array([True, False]))
    assert (list(k), list(e)) == ([2, 3], [False, True])


def test_registered_resample_count_and_seed_are_the_defaults():
    import inspect
    d = inspect.signature(cluster_bootstrap_diff).parameters
    assert (d["n_boot"].default, d["seed"].default) == (5000, 20261215)
