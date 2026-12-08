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
