"""Key loader tests. Synthetic values only; the point is that nothing leaks."""
import os
import stat

import pytest

from collector.envfile import EnvFileError, RedactedEnv, file_mode_warning, load_env, parse_env

FAKE = "CG-FAKEFAKEFAKE0123456789"


def test_parse_basic_forms():
    t = f"# c\n\nexport A={FAKE}\nB='x y'\nC=\"z # kept\"\nD=v # dropped\n"
    assert parse_env(t) == {"A": FAKE, "B": "x y", "C": "z # kept", "D": "v"}


@pytest.mark.parametrize("bad", ["NOEQUALS", "1A=x", "A B=x", "A='open"])
def test_parse_errors_name_the_line_not_the_content(bad):
    with pytest.raises(EnvFileError) as e:
        parse_env(f"OK=1\n{bad}{FAKE}\n" if bad == "NOEQUALS" else f"OK=1\n{bad}\n")
    assert "line 2" in str(e.value)
    assert FAKE not in str(e.value) and bad not in str(e.value)


def test_process_env_wins_over_file(tmp_path):
    f = tmp_path / ".env"
    f.write_text(f"COINGECKO_API_KEY={FAKE}\nSOURCE=keyless\n")
    env = load_env(f, environ={"SOURCE": "pro"})
    assert env["SOURCE"] == "pro" and env["COINGECKO_API_KEY"] == FAKE


def test_missing_file_is_empty_not_an_error(tmp_path):
    assert load_env(tmp_path / "nope", environ={}) == {}


def test_only_wanted_names_are_loaded(tmp_path):
    f = tmp_path / ".env"
    f.write_text(f"COINGECKO_API_KEY={FAKE}\nUNRELATED_SECRET=zzz\n")
    assert "UNRELATED_SECRET" not in load_env(f, environ={})


def test_repr_and_str_never_show_values(tmp_path):
    f = tmp_path / ".env"
    f.write_text(f"COINGECKO_API_KEY={FAKE}\n")
    env = load_env(f, environ={})
    for s in (repr(env), str(env), f"{env}", "%s" % env, repr([env]), repr({"e": env})):
        assert FAKE not in s
    assert isinstance(env, RedactedEnv)


def test_mode_warning(tmp_path):
    f = tmp_path / ".env"
    f.write_text("A=1\n")
    os.chmod(f, 0o644)
    assert "chmod 600" in file_mode_warning(f)
    os.chmod(f, 0o600)
    assert file_mode_warning(f) is None
    assert stat.S_IMODE(os.stat(f).st_mode) == 0o600


def test_check_key_uses_loader_and_does_not_print_key(capsys):
    import importlib.util
    import pathlib
    spec = importlib.util.spec_from_file_location("check_key", pathlib.Path("scripts/check_key.py"))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    body = ('{"plan":"Analyst","current_remaining_monthly_calls":123,"echo":"%s"}' % FAKE).encode()
    rc = m.main(fetch_fn=lambda k: (200, body), env=RedactedEnv(COINGECKO_API_KEY=FAKE))
    out = capsys.readouterr()
    assert rc == 0 and FAKE not in out.out + out.err
