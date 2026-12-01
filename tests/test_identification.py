import numpy as np

from analysis.identification import (dose_response, latency_expected_hours,
                                     placebo_pre_t0)


def _arms(rng, n_sets, shift):
    st = np.repeat(np.arange(n_sets), 1)
    sc = np.repeat(np.arange(n_sets), 3)
    u = rng.normal(0, 0.3, n_sets)
    lt = u[st] + shift + rng.normal(0, 0.5, len(st))
    lc = u[sc] + rng.normal(0, 0.5, len(sc))
    return lt, st, lc, sc


def test_placebo_detects_pre_trend_when_planted():
    rng = np.random.default_rng(1)
    lt, st, lc, sc = _arms(rng, 200, shift=0.5)  # treated were already rising
    est, lo, hi = placebo_pre_t0(lt, st, lc, sc, 200, n_boot=800)
    assert lo > 0 and abs(est - 0.5) < 0.15


def test_placebo_quiet_when_no_pre_trend():
    rng = np.random.default_rng(2)
    lt, st, lc, sc = _arms(rng, 200, shift=0.0)
    est, lo, hi = placebo_pre_t0(lt, st, lc, sc, 200, n_boot=800)
    assert lo < 0 < hi


def test_dose_response_finds_planted_gradient_and_null():
    rng = np.random.default_rng(3)
    rank = rng.integers(1, 41, 400)
    y = (rng.random(400) < 0.2 + 0.01 * rank).astype(float)
    slope, lo, hi = dose_response(rank, y, n_boot=600)
    assert lo > 0
    y0 = (rng.random(400) < 0.4).astype(float)
    slope0, lo0, hi0 = dose_response(rank, y0, n_boot=600)
    assert lo0 < 0 < hi0


def test_latency_assumption():
    assert latency_expected_hours(5) == 5 / 120
