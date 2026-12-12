"""Rolling rules v1, items 10 to 12: power and the checking plan (no data)."""
import math
from pathlib import Path

from analysis import sequential as sq

ROOT = Path(__file__).resolve().parent.parent


def test_sets_needed_matches_the_textbook_formula():
    # p 0.40 vs 0.55: h = 0.3017; ((1.96 + 0.8416) / h)^2 * 1.5 = 129.4 -> 130
    h = 2 * math.asin(math.sqrt(0.55)) - 2 * math.asin(math.sqrt(0.40))
    assert abs(h - 0.3017) < 1e-3
    assert sq.sets_needed(0.4) == 130


def test_boundaries_match_published_lan_demets_obf_values():
    # gsDesign sfLDOF, 3 equally spaced looks, one-sided 0.025: 3.710, 2.511, 1.993
    got = sq.boundaries((1 / 3, 2 / 3, 1))
    for c, want in zip(got, (3.710, 2.511, 1.993)):
        assert abs(c - want) < 0.01


def test_spending_adds_up_to_alpha():
    assert abs(sq.obf_spend(1.0) - 0.05) < 1e-12
    assert sq.obf_spend(0.0) == 0.0


def test_plan_has_no_false_alarm_inflation():
    # Under no effect, the three-check plan rejects about 5% of the time.
    assert abs(sq.plan_power(sq.boundaries(), 0.0) - 0.05) < 0.003


def test_plan_matches_the_numbers_written_in_the_amendment():
    p = sq.plan()
    assert p["fixed_sample_worst_case"] == 130
    assert p["target_comparable_sets"] == 148
    assert p["looks"] == [74, 111, 148]
    assert [round(c, 3) for c in sq.boundaries()] == [2.963, 2.362, 2.018]
    assert [round(sq.level_for(z) * 100, 3) for z in (2.963, 2.362, 2.018)] == [99.695, 98.182, 95.641]
    text = (ROOT / "docs/METHODOLOGY_AMENDMENT_2026-12-12_ROLLING.md").read_text()
    for s in ("148 comparable sets", "74, 111 and 148", "2.963, 2.362 and 2.018", "99.695%, 98.182% and 95.641%"):
        assert s in text


def test_window_one_count_reads_window_one_rows_only():
    src = (ROOT / "scripts/score.py").read_text()
    for name in ("EVENTS_SQL", "CONTROLS_SQL", "CHECKS_SQL"):
        block = src.split(name + " = ")[1].split('"""', 2)[1]
        assert "t0 <= '2026-12-11T23:59:59Z'" in block, name
