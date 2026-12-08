"""Synthetic known-answer generator. No real data is used or implied.

A planted difference in true 72h collapse probability is imposed between
treated pools and 3 matched controls per set. Optional features:
  frailty_sd : shared matched-set effect on the logit scale (within-set dependence)
  p_lost     : probability a pool stops being returned by the API before poll 5
  informative: if True, lost pools are far more likely to be collapsed ones
               (the pessimistic case the 'Unknown as collapsed' bound is for)
"""
from __future__ import annotations

import numpy as np

from .estimator import POLL_HOURS, K

HOURS = np.array(POLL_HOURS, dtype=float)


def expit(x):
    return 1.0 / (1.0 + np.exp(-x))


def logit(p):
    return np.log(p / (1 - p))


def true_difference(p_treated, p_control, frailty_sd, n=400_000, seed=123):
    rng = np.random.default_rng(seed)
    u = rng.normal(0, frailty_sd, n) if frailty_sd > 0 else np.zeros(n)
    return float(np.mean(expit(logit(p_treated) + u) - expit(logit(p_control) + u)))


def _draw_pool(rng, p_collapse, p_lost, informative):
    """Return (last_k, event) for one pool under the polling design."""
    collapsed = rng.random() < p_collapse
    if collapsed:
        # collapse time: front-loaded (truncated exponential over 72h)
        t = min(rng.exponential(18.0), 71.999)
        det = int(np.searchsorted(HOURS, t, side="left")) + 1  # first poll >= t
    else:
        det = None
    if informative:
        lost_p = p_lost * (4.0 if collapsed else 0.25)
    else:
        lost_p = p_lost
    lost = rng.random() < lost_p
    if lost:
        # lost at a uniformly random poll in 1..K-1, but never after detecting an event
        lost_at = int(rng.integers(1, K))
        if det is None or lost_at < det:
            return lost_at, False
    if det is not None:
        return det, True
    return K, False


def simulate(n_sets, p_control, p_treated, ratio=3, frailty_sd=0.0,
             p_lost=0.0, informative=False, seed=0):
    rng = np.random.default_rng(seed)
    set_t, last_t, ev_t = [], [], []
    set_c, last_c, ev_c = [], [], []
    for s in range(n_sets):
        u = rng.normal(0, frailty_sd) if frailty_sd > 0 else 0.0
        pt = expit(logit(p_treated) + u)
        pc = expit(logit(p_control) + u)
        k, e = _draw_pool(rng, pt, p_lost, informative)
        set_t.append(s); last_t.append(k); ev_t.append(e)
        for _ in range(ratio):
            k, e = _draw_pool(rng, pc, p_lost, informative)
            set_c.append(s); last_c.append(k); ev_c.append(e)
    return (np.array(set_t), np.array(last_t), np.array(ev_t),
            np.array(set_c), np.array(last_c), np.array(ev_c))


def simulate_varying_m(n_sets, p_control_by_m, effect, m_cycle=(0, 1, 2, 3),
                       p_lost=0.0, frailty_sd=0.0, informative=False, seed=0):
    """Sets with differing control counts, where risk depends on the count.

    Set s has m = m_cycle[s % len(m_cycle)] controls with collapse probability
    p_control_by_m[m]; its treated pool has that probability plus `effect`.
    With frailty_sd > 0 a shared set effect moves both on the logit scale.
    """
    rng = np.random.default_rng(seed)
    set_t, last_t, ev_t = [], [], []
    set_c, last_c, ev_c = [], [], []
    for s in range(n_sets):
        m = m_cycle[s % len(m_cycle)]
        pc = p_control_by_m[m]
        pt = pc + effect
        if frailty_sd > 0:
            u = rng.normal(0, frailty_sd)
            pc, pt = expit(logit(pc) + u), expit(logit(pt) + u)
        k, e = _draw_pool(rng, pt, p_lost, informative)
        set_t.append(s); last_t.append(k); ev_t.append(e)
        for _ in range(m):
            k, e = _draw_pool(rng, pc, p_lost, informative)
            set_c.append(s); last_c.append(k); ev_c.append(e)
    return (np.array(set_t), np.array(last_t), np.array(ev_t),
            np.array(set_c), np.array(last_c), np.array(ev_c))
