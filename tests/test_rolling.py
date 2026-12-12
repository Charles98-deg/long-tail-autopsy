"""Rolling rules v1 (items 7, 9 to 13), on made-up data only."""
from datetime import datetime, timezone

from analysis import rolling as r
from scripts import rolling_publish as pub
from tests.rolling_fixtures import DOWN, FLAT, event, pool, synthetic_events

W2 = datetime(2026, 12, 16, 10, 0, tzinfo=timezone.utc)
W1 = datetime(2026, 12, 10, 10, 0, tzinfo=timezone.utc)
GAP = datetime(2026, 12, 13, 10, 0, tzinfo=timezone.utc)


def test_windows():
    assert r.window_of(event(1, W1, pool("a", W1), [])) == 1
    assert r.window_of(event(1, GAP, pool("a", GAP), [])) is None
    assert r.window_of(event(1, W2, pool("a", W2), [])) == 2
    assert r.window_of(event(1, datetime(2026, 12, 15, 1, 14, 59, tzinfo=timezone.utc), pool("a", W2), [])) is None
    assert r.window_of(event(1, datetime(2026, 12, 28, tzinfo=timezone.utc), pool("a", W2), [])) is None


def test_statuses():
    assert r.pool_status(pool("a", W2, DOWN), False) == ("collapse", 6)
    migr = [("1000", "1000"), ("100", "900")] + [("100", "900")] * 3
    assert r.pool_status(pool("a", W2, migr), False) == ("migration", 6)
    assert r.pool_status(pool("a", W2, FLAT), False) == ("no_drop", None)
    assert r.pool_status(pool("a", W2, FLAT[:4] + [None]), False) == ("not_enough_data", None)
    cens = pool("c", W2, FLAT, censor_at=W2.replace(hour=20))
    assert r.pool_status(cens, True) == ("censored", None)


def test_a_coin_is_published_only_when_all_its_checks_are_done():
    done = event(1, W2, pool("a", W2), [pool("c", W2)])
    waiting = event(2, W2, pool("b", W2), [pool("d", W2, pending_from=4)])
    rows = r.coin_rows([done, waiting], w1_open=False)
    assert {x["pool"] for x in rows} == {"a", "c"}
    assert {x["role"] for x in rows} == {"trending", "lookalike"}
    assert all(x["study_window"] == 2 for x in rows)


def test_window_one_is_never_touched_before_its_result_is_public():
    w1 = event(1, W1, pool("a", W1, DOWN), [pool("c", W1)])
    assert r.coin_rows([w1], w1_open=False) == []
    assert len(r.coin_rows([w1], w1_open=True)) == 2


def test_scoreboard_ignores_window_one_and_outside_group():
    ev = synthetic_events(n=10) + [event(99, W1, pool("x", W1, DOWN), [pool("y", W1)])] + \
        [event(98, W2, pool("z", W2, DOWN), [pool("q", W2)], grp="outside")]
    b = r.scoreboard(ev, "2026-12-20", n_boot=200)
    assert b["finished_sets"] == 10
    assert b["label"] == "too_early"
    assert b["next_check_sets"] == 74


def test_early_read_and_no_check_before_74_sets():
    b = r.scoreboard(synthetic_events(n=50), "2026-12-20", n_boot=200)
    assert b["label"] == "early_read"
    assert b["checks"] == [{"check": 1, "sets": 74, "made": False}]
    assert b["answer"] is None


def test_a_large_planted_gap_is_found_at_the_first_check():
    b = r.scoreboard(synthetic_events(n=80, p_t=0.8, p_c=0.1), "2026-12-26", n_boot=500)
    assert b["checks"][0]["made"] and b["checks"][0]["sets"] == 74
    assert b["answer"] == "more_often" and b["answer_check"] == 1 and b["label"] == "answer"


def test_no_gap_gives_no_answer_and_points_to_the_next_check():
    b = r.scoreboard(synthetic_events(n=80, p_t=0.3, p_c=0.3, seed=3), "2026-12-26", n_boot=500)
    assert b["answer"] is None
    assert b["next_check_sets"] == 111


def test_each_check_uses_the_first_sets_in_entry_order():
    ev = synthetic_events(n=80, p_t=0.8, p_c=0.1)
    a = r.sequential_checks(r.rolling_sets(ev), n_boot=300)
    b = r.sequential_checks(r.rolling_sets(list(reversed(ev))), n_boot=300)
    assert a == b


def test_scoreboard_is_written_once_a_day_after_0115():
    ev = synthetic_events(n=5)
    early = datetime(2026, 12, 16, 1, 0, tzinfo=timezone.utc)
    late = datetime(2026, 12, 16, 1, 20, tzinfo=timezone.utc)
    assert pub.plan_writes(ev, True, set(), early, False)[1] is None
    assert pub.plan_writes(ev, True, set(), late, False)[1]["day"] == "2026-12-16"
    assert pub.plan_writes(ev, True, set(), late, True)[1] is None


def test_published_coins_are_not_written_again():
    ev = synthetic_events(n=3)
    first, _ = pub.plan_writes(ev, True, set(), W2, True)
    done = {(x["event_id"], x["pool"]) for x in first}
    again, _ = pub.plan_writes(ev, True, done, W2, True)
    assert first and again == []


def test_publisher_reads_both_windows_and_nothing_after_window_two():
    for sql in (pub.EVENTS_SQL, pub.CONTROLS_SQL, pub.CHECKS_SQL):
        assert "e.t0 <= '2026-12-27T23:59:59Z'" in sql
