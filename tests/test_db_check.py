"""db_check must refuse without a secret and must plan only, never select study rows."""
from scripts import db_check


def test_refuses_without_secret(monkeypatch, capsys):
    monkeypatch.delenv("SCORING_DB_URL", raising=False)
    assert db_check.main() == 10
    assert "::error title=db_check 10::" in capsys.readouterr().out


def test_covers_every_query_of_both_runs():
    names = set(db_check.queries_to_plan())
    assert {"score.EVENTS_SQL", "score.CONTROLS_SQL", "score.CHECKS_SQL", "score.FULL_RUNS_SQL",
            "score.RESULT_EXISTS_SQL", "rolling.EVENTS_SQL", "rolling.CONTROLS_SQL",
            "rolling.CHECKS_SQL", "rolling.W1_OPEN_SQL", "rolling.DONE_SQL",
            "rolling.DAY_SQL", "insert.result_rows", "insert.coin_results",
            "insert.scoreboard_rows"} == names
    assert all("%s" not in sql for sql in db_check.queries_to_plan().values())


def test_login_errors_are_told_apart():
    assert db_check.classify(Exception('FATAL: password authentication failed for user "x"')) == 12
    assert db_check.classify(Exception("connection to server failed: Network is unreachable")) == 11


def test_result_insert_uses_the_columns_score_writes():
    cols = db_check.result_columns()
    assert "details" in cols and "snapshot_sha256" in cols and "matched_sets" in cols
    sql = db_check.queries_to_plan()["insert.result_rows"]
    assert sql.startswith("insert into public.result_rows (") and "select" not in sql
