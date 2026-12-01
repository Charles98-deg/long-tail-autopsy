"""Identification checks. All three are defined BEFORE data exist.

1. placebo_pre_t0: compare the pre-t0 liquidity change of treated vs matched
   controls. Treated pools are first seen at t0; the earliest snapshot we hold
   for a pool (from new_pools sampling) gives L(t_first). Placebo statistic =
   mean log(L(t0)/L(t_first)) per arm, difference with a matched-set bootstrap
   CI. A clearly nonzero difference means matching failed on trajectory.
2. dose_response: collapse rate by trending-rank tercile at t0 (rank 1 = top).
   Cochran-Armitage-style trend via a simple regression slope; reported with
   a set-bootstrap CI. No monotone pattern -> weaker evidence for a
   'trending' mechanism.
3. latency_lower_bound: how late is t0 relative to true entry? With poll gap g
   the true entry lies in (t0 - g, t0]; the expected lateness is g/2 if entry
   times are uniform. Reported as an assumption-labelled bound, not a measurement.
"""
from __future__ import annotations

import numpy as np


def placebo_pre_t0(log_ratio_treated, set_t, log_ratio_control, set_c, n_sets,
                   n_boot=2000, seed=0):
    rng = np.random.default_rng(seed)
    sum_t = np.bincount(set_t, weights=log_ratio_treated, minlength=n_sets)
    n_t = np.bincount(set_t, minlength=n_sets).astype(float)
    sum_c = np.bincount(set_c, weights=log_ratio_control, minlength=n_sets)
    n_c = np.bincount(set_c, minlength=n_sets).astype(float)
    est = sum_t.sum() / n_t.sum() - sum_c.sum() / n_c.sum()
    w = rng.multinomial(n_sets, np.full(n_sets, 1.0 / n_sets), size=n_boot).astype(float)
    d = (w @ sum_t) / (w @ n_t) - (w @ sum_c) / (w @ n_c)
    lo, hi = np.quantile(d, [0.025, 0.975])
    return float(est), float(lo), float(hi)


def dose_response(rank, collapsed, n_boot=2000, seed=0):
    """Slope of collapse indicator on standardized rank among treated pools."""
    rank = np.asarray(rank, float)
    y = np.asarray(collapsed, float)
    z = (rank - rank.mean()) / rank.std()
    slope = float(np.polyfit(z, y, 1)[0])
    rng = np.random.default_rng(seed)
    n = len(y)
    b = []
    for _ in range(n_boot):
        i = rng.integers(0, n, n)
        if z[i].std() == 0:
            continue
        b.append(np.polyfit(z[i], y[i], 1)[0])
    lo, hi = np.quantile(b, [0.025, 0.975])
    return slope, float(lo), float(hi)


def latency_expected_hours(poll_gap_minutes: float) -> float:
    return poll_gap_minutes / 2.0 / 60.0
