"""Primary estimator: difference in 72h cumulative collapse probability.

Design (see METHODOLOGY.md): every pool is observed at fixed polls
POLL_HOURS = (1, 6, 24, 48, 72) after t0. A pool has:
  last_k : index (1..5) of its last successful poll
  event  : True if it was found collapsed at poll last_k
A pool that collapses stops being tracked (last_k = event poll).
Pools lost earlier (API stopped returning them) have event=False, last_k < 5.

Kaplan-Meier on this 5-point grid gives S(72h); cumulative incidence = 1 - S.
Uncertainty: cluster bootstrap that resamples whole matched sets
(one treated pool + its controls), so dependence inside a set is preserved.

Weights (amendment item 23): a treated pool counts 1 and each of its m controls
1/m, where m counts the controls with at least one reading (last_k >= 1). A set
without a reading in both arms is left out of the comparison and counted.
"""
from __future__ import annotations

import numpy as np

POLL_HOURS = (1, 6, 24, 48, 72)
K = len(POLL_HOURS)


def counts(last_k: np.ndarray, event: np.ndarray) -> np.ndarray:
    """Return length-2K vector [events at poll 1..K, censored after poll 1..K]."""
    out = np.zeros(2 * K)
    for k in range(1, K + 1):
        out[k - 1] = np.sum((last_k == k) & event)
        out[K + k - 1] = np.sum((last_k == k) & ~event)
    return out


def km_cumulative_incidence(c: np.ndarray) -> np.ndarray:
    """c: (..., 2K) counts. Returns (...,) 1 - S(K) with KM on the poll grid.

    Pools censored after poll k are at risk at polls <= k and not afterwards.
    """
    c = np.asarray(c, dtype=float)
    d = c[..., :K]
    cens = c[..., K:]
    total = d.sum(-1) + cens.sum(-1)
    leaving_before = np.zeros_like(total)
    surv = np.ones_like(total)
    for k in range(K):
        at_risk = total - leaving_before
        with np.errstate(divide="ignore", invalid="ignore"):
            h = np.where(at_risk > 0, d[..., k] / at_risk, 0.0)
        surv = surv * (1.0 - h)
        leaving_before = leaving_before + d[..., k] + cens[..., k]
    return 1.0 - surv


def difference(treated: np.ndarray, control: np.ndarray) -> float:
    return float(km_cumulative_incidence(treated) - km_cumulative_incidence(control))


def set_count_matrices(set_id_t, last_t, ev_t, set_id_c, last_c, ev_c, n_sets):
    """Per-matched-set count matrices (n_sets, 2K) for treated and controls.

    Control rows are divided by the number of controls that have a reading.
    """
    for last_k in (last_t, last_c):
        if np.any((np.asarray(last_k) < 0) | (np.asarray(last_k) > K)):
            raise ValueError(f"poll index outside 0..{K}")
    ids = np.concatenate([set_id_t, set_id_c])
    if np.any((ids < 0) | (ids >= n_sets)):
        raise ValueError(f"set id outside 0..{n_sets - 1}")
    mt = np.zeros((n_sets, 2 * K))
    mc = np.zeros((n_sets, 2 * K))
    for s in range(n_sets):
        m = set_id_t == s
        if m.sum() != 1:
            raise ValueError(f"set {s} needs exactly one treated pool")
        mt[s] = counts(last_t[m], ev_t[m])
        m = set_id_c == s
        m = m & (last_c > 0)
        if m.any():
            mc[s] = counts(last_c[m], ev_c[m]) / m.sum()
    return mt, mc


def comparable_sets(mt, mc):
    """Return (mt, mc) for sets read in both arms, and the number left out."""
    keep = (mt.sum(1) > 0) & (mc.sum(1) > 0)
    return mt[keep], mc[keep], int((~keep).sum())


def cluster_bootstrap_diff(mt, mc, n_boot=5000, seed=20261215, alpha=0.05):
    """Percentile CI for the 72h difference, resampling comparable sets."""
    mt, mc, _ = comparable_sets(mt, mc)
    if mt.shape[0] == 0:
        raise ValueError("no comparable matched sets")
    rng = np.random.default_rng(seed)
    s = mt.shape[0]
    w = rng.multinomial(s, np.full(s, 1.0 / s), size=n_boot).astype(float)  # (B, S)
    bt = w @ mt
    bc = w @ mc
    diffs = km_cumulative_incidence(bt) - km_cumulative_incidence(bc)
    lo, hi = np.quantile(diffs, [alpha / 2, 1 - alpha / 2])
    est = float(km_cumulative_incidence(mt.sum(0)) - km_cumulative_incidence(mc.sum(0)))
    return est, float(lo), float(hi)


def unknown_as_collapsed(last_k, event, list_censored=None):
    """Sensitivity bound: a pool lost before poll K is counted as collapsed at
    its next scheduled poll (index last_k + 1). Controls censored because they
    entered a list are not Unknown; mark them in `list_censored`."""
    last_k = last_k.copy()
    event = event.copy()
    lost = (~event) & (last_k < K)
    if list_censored is not None:
        lost &= ~np.asarray(list_censored, dtype=bool)
    last_k[lost] += 1
    event[lost] = True
    return last_k, event
