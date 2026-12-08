"""The stored form of the database password, checked against RFC 7677's vector."""
import base64
import hashlib
import hmac
import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location(
    "collector_admin", Path(__file__).parents[1] / "scripts" / "collector_admin.py")
admin = importlib.util.module_from_spec(spec)
spec.loader.exec_module(admin)

NONCE = "rOprNGfwEbeRWgbNEkqO%hvYDpWUa2RaTCAfuxFIlj)hNlF$k0"


def test_scram_verifier_matches_rfc_7677():
    # RFC 7677 section 3: password "pencil", this salt, 4096 iterations. The
    # exchange's server signature proves the server key inside the verifier.
    verifier = admin.scram_verifier("pencil", base64.b64decode("W22ZaJ0SNY7soEsUEjb6gQ=="))
    _, head, keys = verifier.split("$")
    assert head == "4096:W22ZaJ0SNY7soEsUEjb6gQ=="
    auth = (f"n=user,r=rOprNGfwEbeRWgbNEkqO,r={NONCE},s=W22ZaJ0SNY7soEsUEjb6gQ==,i=4096,"
            f"c=biws,r={NONCE}").encode()
    server_key = base64.b64decode(keys.split(":")[1])
    signature = base64.b64encode(hmac.new(server_key, auth, hashlib.sha256).digest()).decode()
    assert signature == "6rriTRBi23WpRR/wtup+mMhUZUn/dB5nLTJRsjl95G4="


def test_private_file_is_owner_only(tmp_path):
    path = tmp_path / "s"
    path.write_text("old")
    path.chmod(0o644)
    admin.write_private(path, "new")
    assert path.read_text() == "new" and path.stat().st_mode & 0o777 == 0o600


def test_vault_sql_refuses_anything_but_our_own_password():
    import pytest
    assert "'" + "ab" * 32 + "'" in admin.vault_sql("ab" * 32)
    for bad in ("", "x" * 64, "ab" * 31, "'); --".ljust(64, "a")):
        with pytest.raises(SystemExit):
            admin.vault_sql(bad)


def test_rotate_also_replaces_the_vault_copy_the_timer_sends(tmp_path, monkeypatch):
    calls = []
    monkeypatch.setattr(admin, "SECRET_FILE", tmp_path / "secret")
    monkeypatch.setattr(admin, "cli", lambda folder, *a: calls.append(
        (a[0], Path(a[a.index("--file") + 1]).read_text() if "--file" in a else "")) or "")
    admin.rotate()
    gate = admin.read_secret("COLLECTOR_SECRET")
    assert [c[0] for c in calls] == ["db", "secrets", "db"]
    assert "vault." in calls[2][1] and gate in calls[2][1]


def test_manual_call_is_refused_once_the_timer_is_on(tmp_path, monkeypatch):
    import pytest
    marker = tmp_path / "on"
    marker.write_text("")
    monkeypatch.setattr(admin, "SWITCHED_ON", marker)
    with pytest.raises(SystemExit, match="switched on"):
        admin.call()
