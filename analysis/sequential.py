"""Rolling rules v1: the coin count for a firm answer, and the checking plan.

Written 12 Dec 2026, before window 2 opens and before any window-1 outcome is
seen. Two jobs, both fixed in `docs/METHODOLOGY_AMENDMENT_2026-12-12_ROLLING.md`:

1. Power: how many comparable matched sets a firm yes or no needs, for the
   smallest gap worth reporting. Same formula as statsmodels'
   `NormalIndPower().solve_power` on Cohen's h (arcsine), written with the
   standard library because the package index cannot be reached from the
   machine that wrote this. `python -m analysis.sequential` prints the table.
2. Checking plan: Lan-DeMets alpha spending with the O'Brien-Fleming-type
   function, two-sided alpha 0.05, so that looking at fixed check points does
   not raise the chance of a false "yes". Boundaries come from numerical
   integration of the group-sequential normal model (Armitage-McPherson-Rowe
   recursion), no simulation.

Nothing here reads data. It is arithmetic on assumptions stated below.
"""
from __future__ import annotations

import math
from statistics import NormalDist

import numpy as np

N01 = NormalDist()
ALPHA = 0.05                      # two-sided, as in the method (L130)
POWER = 0.80
SMALLEST_GAP = 0.15               # 15 percentage points (method section 7 calibration effect)
CONTROL_RATES = (0.2, 0.3, 0.4, 0.5, 0.6)   # unknown; the worst case is used
CONTROLS_PER_SET = 2.0            # window 1 had 78 comparison coins for 27 sets (2.9); 2 is the cautious figure
NOT_COMPARABLE = 0.10             # share of sets expected to drop out (no counted check on one side)
FRACTIONS = (0.5, 0.75, 1.0)      # fixed check points, as shares of the target count


def cohen_h(p1: float, p2: float) -> float:
    return 2 * math.asin(math.sqrt(p1)) - 2 * math.asin(math.sqrt(p2))


def sets_needed(p_control: float, gap: float = SMALLEST_GAP, alpha: float = ALPHA,
                power: float = POWER, ratio: float = CONTROLS_PER_SET) -> int:
    """Trending coins (matched sets) for a fixed-sample two-sided test.
    nobs1 = ((z_{1-a/2} + z_{power}) / h)^2 * (1 + 1/ratio), as statsmodels."""
    h = abs(cohen_h(p_control + gap, p_control))
    z = N01.inv_cdf(1 - alpha / 2) + N01.inv_cdf(power)
    return math.ceil((z / h) ** 2 * (1 + 1 / ratio))


def obf_spend(t: float, alpha: float = ALPHA) -> float:
    """Lan-DeMets O'Brien-Fleming-type spending (gsDesign `sfLDOF`), applied to each
    side with alpha/2, so the total two-sided alpha spent by fraction t is twice this."""
    if t <= 0:
        return 0.0
    side = alpha / 2
    return 2 * (2 - 2 * N01.cdf(N01.inv_cdf(1 - side / 2) / math.sqrt(t)))


def _grid(step: float = 0.005, lim: float = 9.0) -> np.ndarray:
    return np.arange(-lim, lim + step / 2, step)


def boundaries(fractions=FRACTIONS, alpha: float = ALPHA, step: float = 0.005) -> list[float]:
    """Two-sided symmetric z boundaries c_k so that P(|Z_k| >= c_k first at look k
    under no effect) equals the alpha spent between looks k-1 and k."""
    x = _grid(step)
    out: list[float] = []
    dens = None          # density of the continuing paths on the B-scale at the last look
    prev_t = 0.0
    for t in fractions:
        target = obf_spend(t, alpha) - obf_spend(prev_t, alpha)
        sd_t = math.sqrt(t)
        if dens is None:
            # First look: Z ~ N(0,1).
            c = N01.inv_cdf(1 - target / 2)
            out.append(c)
            b = x * sd_t                          # B-values on a grid, B = Z sqrt(t)
            dens = np.array([N01.pdf(v) for v in x]) / sd_t * (np.abs(x) < c)
            bgrid = b
            prev_t = t
            continue
        # Density of B at t from continuing paths at prev_t (B increments ~ N(0, t - prev)).
        inc = math.sqrt(t - prev_t)
        b_new = x * sd_t
        db = bgrid[1] - bgrid[0]
        kern = np.exp(-0.5 * ((b_new[:, None] - bgrid[None, :]) / inc) ** 2) / (inc * math.sqrt(2 * math.pi))
        new_dens = kern @ dens * db               # density over b_new
        # Find c with mass of |Z| >= c equal to target.
        dz = x[1] - x[0]
        zdens = new_dens * sd_t                   # density over Z = B / sqrt(t)
        tail = np.cumsum((zdens * dz)[::-1])[::-1]  # P(Z >= x) on the grid
        # Symmetric: P(|Z| >= c) = 2 P(Z >= c).
        two = 2 * tail
        idx = int(np.argmax(two <= target))
        # Linear interpolation between the two grid points around the target.
        x0, x1, y0, y1 = x[idx - 1], x[idx], two[idx - 1], two[idx]
        c = float(x0 + (y0 - target) * (x1 - x0) / (y0 - y1))
        out.append(c)
        dens = new_dens * (np.abs(x) < c)
        bgrid = b_new
        prev_t = t
    return out


def level_for(c: float) -> float:
    """The two-sided interval level whose edges sit at +-c standard errors."""
    return 1 - 2 * (1 - N01.cdf(c))


def plan() -> dict:
    """Everything the amendment quotes, recomputed."""
    table = {p: sets_needed(p) for p in CONTROL_RATES}
    fixed = max(table.values())
    # Inflation for the three-look plan: power of the plan at the fixed count, by integration.
    bounds = boundaries()
    infl = inflation(bounds)
    target = math.ceil(fixed * infl / (1 - NOT_COMPARABLE))
    looks = [math.ceil(target * f) for f in FRACTIONS]
    return {
        "sets_needed_fixed_by_control_rate": table,
        "fixed_sample_worst_case": fixed,
        "sequential_inflation": round(infl, 4),
        "target_comparable_sets": target,
        "looks": looks,
        "boundaries_z": [round(c, 3) for c in bounds],
        "interval_levels": [round(level_for(c), 5) for c in bounds],
        "gap_10_points_worst_case": max(sets_needed(p, gap=0.10) for p in CONTROL_RATES),
    }


def plan_power(bounds, drift: float, fractions=FRACTIONS) -> float:
    """Power of the symmetric plan when the fixed-sample design has drift theta
    (Z at t=1 ~ N(drift, 1)). Monte Carlo free: grid recursion."""
    x = _grid()
    dz = x[1] - x[0]
    stop = 0.0
    prev_t = 0.0
    dens = None
    bgrid = None
    for t, c in zip(fractions, bounds):
        sd = math.sqrt(t)
        b_new = x * sd
        if dens is None:
            zd = np.array([N01.pdf(v - drift * sd) for v in x])
            stop += float(zd[np.abs(x) >= c].sum() * dz)
            dens = zd / sd * (np.abs(x) < c)
        else:
            inc = math.sqrt(t - prev_t)
            db = bgrid[1] - bgrid[0]
            mean_shift = drift * (t - prev_t)
            kern = np.exp(-0.5 * ((b_new[:, None] - bgrid[None, :] - mean_shift) / inc) ** 2) / (inc * math.sqrt(2 * math.pi))
            nd = kern @ dens * db
            zd = nd * sd
            stop += float(zd[np.abs(x) >= c].sum() * dz)
            dens = nd * (np.abs(x) < c)
        bgrid = b_new
        prev_t = t
    return stop


def inflation(bounds, power: float = POWER, alpha: float = ALPHA) -> float:
    """Sample-size factor so the plan keeps the fixed design's power."""
    base = N01.inv_cdf(1 - alpha / 2) + N01.inv_cdf(power)
    lo, hi = 1.0, 1.5
    for _ in range(40):
        mid = (lo + hi) / 2
        if plan_power(bounds, base * math.sqrt(mid)) >= power:
            hi = mid
        else:
            lo = mid
    return hi


if __name__ == "__main__":
    import json
    print(json.dumps(plan(), indent=2))
