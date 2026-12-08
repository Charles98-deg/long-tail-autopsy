"""Secondary outcomes (amendment item 25): two-sided bootstrap p-value and Holm
adjustment over a family of three. Synthetic data; numbers worked by hand."""
import numpy as np
import pytest

from analysis.estimator import (bootstrap_diffs, bootstrap_p_value,
                                cluster_bootstrap_diff, holm,
                                p_from_resamples, set_count_matrices,
                                within_polls)
from analysis.known_answer import run_varying_m
from analysis.sim import simulate, simulate_varying_m


def test_p_value_is_twice_the_smaller_share():
    assert p_from_resamples([0.1, 0.2, 0.3, 0.4]) == 0.0
    assert p_from_resamples([-0.1, 0.1, 0.2, 0.3]) == 0.5
    assert p_from_resamples([-0.3, -0.2, -0.1, 0.1]) == 0.5


def test_p_value_counts_zero_on_both_sides_and_is_at_most_one():
    assert p_from_resamples([0.0, 0.0, 0.0]) == 1.0
    # 1 below, 2 at zero, 1 above: both shares are 0.75
    assert p_from_resamples([-0.1, 0.0, 0.0, 0.1]) == 1.0


def test_rounding_noise_around_zero_is_zero():
    assert p_from_resamples([1e-17, 2e-16, 5e-17]) == 1.0


def test_no_resamples_is_an_error():
    with pytest.raises(ValueError):
        p_from_resamples([])


def test_p_value_uses_the_resamples_behind_the_interval():
    mt, mc = set_count_matrices(*simulate(60, 0.4, 0.55, seed=3), 60)
    diffs = bootstrap_diffs(mt, mc)
    assert diffs.shape == (5000,)
    _, lo, hi = cluster_bootstrap_diff(mt, mc)
    assert (lo, hi) == tuple(np.quantile(diffs, [0.025, 0.975]))
    assert bootstrap_p_value(mt, mc) == p_from_resamples(diffs)


def test_interval_and_p_value_see_the_same_zero():
    # three controls each weighing 1/3 leave rounding noise where the arms are equal
    mt, mc = set_count_matrices(*simulate(40, 0.4, 0.4, p_lost=0.3, seed=11), 40)
    diffs = bootstrap_diffs(mt, mc)
    assert not np.any((diffs != 0) & (np.abs(diffs) <= 1e-12))


def test_24h_outcome_ignores_what_happens_after_the_third_check():
    last = np.array([0, 1, 3, 4, 5, 5])
    event = np.array([False, True, True, True, False, True])
    k, e = within_polls(last, event, 3)
    assert list(k) == [0, 1, 3, 3, 3, 3]
    assert list(e) == [False, True, True, False, False, False]
    assert list(last) == [0, 1, 3, 4, 5, 5]  # the input is left alone


@pytest.mark.parametrize("horizon", [0, 6])
def test_horizon_must_be_a_poll(horizon):
    with pytest.raises(ValueError):
        within_polls(np.array([1]), np.array([True]), horizon)


def test_holm_hand_example():
    assert holm([0.01, 0.04, 0.03]) == pytest.approx([0.03, 0.06, 0.06])


def test_holm_is_capped_at_one_and_keeps_input_order():
    assert holm([0.5, 0.6, 0.01]) == pytest.approx([1.0, 1.0, 0.03])


def test_an_outcome_that_cannot_be_computed_stays_in_the_family():
    adjusted = holm([None, 0.01, 0.04])
    assert adjusted[0] is None
    assert adjusted[1:] == pytest.approx([0.03, 0.08])


@pytest.mark.parametrize("family", [[0.01], [0.1, 0.2], [0.1] * 4, [0.1, 1.2, 0.1]])
def test_holm_refuses_anything_but_three_p_values(family):
    with pytest.raises(ValueError):
        holm(family)


def test_frailty_makes_pools_of_one_set_alike():
    n = 3000
    data = simulate_varying_m(n, {1: 0.4}, 0.0, m_cycle=(1,), frailty_sd=2.0, seed=4)
    treated, control = data[2].astype(float), data[5].astype(float)
    assert np.corrcoef(treated, control)[0, 1] > 0.25
    flat = simulate_varying_m(n, {1: 0.4}, 0.0, m_cycle=(1,), seed=4)
    assert abs(np.corrcoef(flat[2].astype(float), flat[5].astype(float))[0, 1]) < 0.1


def test_varying_m_with_frailty_and_loss_is_calibrated():
    null = run_varying_m(effect=0.0, frailty_sd=1.0, p_lost=0.10, reps=120,
                         n_boot=400, seed0=7000)
    assert null["truth"] == pytest.approx(0.0, abs=1e-9)
    assert null["reject"] <= 0.13 and null["p_reject"] <= 0.13
    eff = run_varying_m(effect=0.15, frailty_sd=1.0, p_lost=0.10, reps=120,
                        n_boot=400, seed0=8000)
    # frailty on the logit scale shrinks the planted probability gap
    assert 0.10 < eff["truth"] < 0.15
    assert abs(eff["bias"]) < 0.03
    assert eff["coverage"] >= 0.85
