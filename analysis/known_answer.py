"""Known-answer calibration. Run: python -I -m analysis.known_answer

Reports, per scenario: mean bias, 95% CI coverage of the TRUE difference,
and rejection rate (CI excludes 0). With true difference 0 the rejection
rate is the false-positive rate. Synthetic data only.
"""
from __future__ import annotations

import sys

import numpy as np

from .estimator import (bootstrap_p_value, cluster_bootstrap_diff,
                        km_cumulative_incidence, set_count_matrices,
                        unknown_as_collapsed)
from .sim import (expit, logit, simulate, simulate_varying_m,
                  true_difference)


def run_scenario(n_sets, p_c, p_t, frailty_sd=0.0, p_lost=0.0, informative=False,
                 reps=300, n_boot=800, seed0=1000):
    truth = true_difference(p_t, p_c, frailty_sd)
    u = np.random.default_rng(123).normal(0, frailty_sd, 400_000) if frailty_sd > 0 else np.zeros(1)
    truth_c = float(np.mean(expit(logit(p_c) + u)))
    est, cover, reject = [], [], []
    arm_c_cens, arm_c_coll = [], []
    for r in range(reps):
        st, lt, et, sc, lc, ec = simulate(n_sets, p_c, p_t, frailty_sd=frailty_sd,
                                          p_lost=p_lost, informative=informative,
                                          seed=seed0 + r)
        mt, mc = set_count_matrices(st, lt, et, sc, lc, ec, n_sets)
        e, lo, hi = cluster_bootstrap_diff(mt, mc, n_boot=n_boot, seed=r)
        est.append(e)
        cover.append(lo <= truth <= hi)
        reject.append(lo > 0 or hi < 0)
        # bound: lost pools counted as collapsed
        lt2, et2 = unknown_as_collapsed(lt, et)
        lc2, ec2 = unknown_as_collapsed(lc, ec)
        mt2, mc2 = set_count_matrices(st, lt2, et2, sc, lc2, ec2, n_sets)
        arm_c_cens.append(float(km_cumulative_incidence(mc.sum(0))))
        arm_c_coll.append(float(km_cumulative_incidence(mc2.sum(0))))
    est = np.array(est)
    return {
        "truth": truth,
        "mean_est": float(est.mean()),
        "bias": float(est.mean() - truth),
        "coverage": float(np.mean(cover)),
        "reject": float(np.mean(reject)),
        "truth_control_arm": truth_c,
        "control_arm_censor_loss": float(np.mean(arm_c_cens)),
        "control_arm_loss_as_collapsed": float(np.mean(arm_c_coll)),
    }


def run_varying_m(n_sets=147, effect=0.15, reps=300, n_boot=800, seed0=1000,
                  frailty_sd=0.0, p_lost=0.0, informative=False):
    """0 to 3 controls per set, risk rising with the count. 147 sets gives about
    110 comparable ones. `p_reject` is the share with p < 0.05."""
    risk = {0: 0.2, 1: 0.2, 2: 0.4, 3: 0.6}
    # The gap the weighted comparison should find: sets with 1, 2, 3 controls.
    truth = effect if not frailty_sd else float(np.mean(
        [true_difference(risk[m] + effect, risk[m], frailty_sd) for m in (1, 2, 3)]))
    est, cover, reject, p_reject = [], [], [], []
    for r in range(reps):
        data = simulate_varying_m(n_sets, risk, effect, p_lost=p_lost,
                                  frailty_sd=frailty_sd, informative=informative,
                                  seed=seed0 + r)
        mt, mc = set_count_matrices(*data, n_sets)
        e, lo, hi = cluster_bootstrap_diff(mt, mc, n_boot=n_boot, seed=r)
        est.append(e)
        cover.append(lo <= truth <= hi)
        reject.append(lo > 0 or hi < 0)
        p_reject.append(bootstrap_p_value(mt, mc, n_boot=n_boot, seed=r) < 0.05)
    return {"truth": truth, "bias": float(np.mean(est) - truth),
            "coverage": float(np.mean(cover)), "reject": float(np.mean(reject)),
            "p_reject": float(np.mean(p_reject))}


SCENARIOS = [
    ("null, no loss, no frailty", dict(n_sets=110, p_c=0.40, p_t=0.40)),
    ("null, frailty sd=1.0", dict(n_sets=110, p_c=0.40, p_t=0.40, frailty_sd=1.0)),
    ("+15 pts, no loss", dict(n_sets=110, p_c=0.40, p_t=0.55)),
    ("+15 pts, frailty sd=1.0", dict(n_sets=110, p_c=0.40, p_t=0.55, frailty_sd=1.0)),
    ("+15 pts, 10% random loss", dict(n_sets=110, p_c=0.40, p_t=0.55, p_lost=0.10)),
    ("+15 pts, 10% INFORMATIVE loss", dict(n_sets=110, p_c=0.40, p_t=0.55, p_lost=0.10, informative=True)),
    ("+8 pts, no loss (underpowered)", dict(n_sets=110, p_c=0.40, p_t=0.48)),
    ("+15 pts, n=60 sets", dict(n_sets=60, p_c=0.40, p_t=0.55)),
]


VARYING_M = [
    ("plain", {}),
    ("frailty", dict(frailty_sd=1.0)),
    ("10% loss", dict(p_lost=0.10)),
    ("frailty + 10% loss", dict(frailty_sd=1.0, p_lost=0.10)),
    ("frailty + INFORMATIVE loss", dict(frailty_sd=1.0, p_lost=0.10, informative=True)),
]


if __name__ == "__main__":
    reps = int(sys.argv[1]) if len(sys.argv) > 1 else 300
    print(f"reps={reps}; synthetic data only")
    print(f"{'scenario':34s} {'truth':>6s} {'bias':>7s} {'cover':>6s} {'reject':>7s} | control-arm 72h: {'true':>5s} {'censor':>7s} {'as-collapsed':>13s}")
    for name, kw in SCENARIOS:
        r = run_scenario(reps=reps, **kw)
        print(f"{name:34s} {r['truth']:6.3f} {r['bias']:7.3f} {r['coverage']:6.2f} {r['reject']:7.2f} {r['truth_control_arm']:23.3f} {r['control_arm_censor_loss']:7.3f} {r['control_arm_loss_as_collapsed']:13.3f}")
    print(f"{'0-3 controls per set':34s} {'truth':>6s} {'bias':>7s} {'cover':>6s} {'reject':>7s} {'p<0.05':>7s}")
    for effect in (0.0, 0.15):
        for name, kw in VARYING_M:
            r = run_varying_m(effect=effect, reps=reps, **kw)
            print(f"{('null' if not effect else '+15') + ', ' + name:34s} {r['truth']:6.3f} {r['bias']:7.3f} "
                  f"{r['coverage']:6.2f} {r['reject']:7.2f} {r['p_reject']:7.2f}")
