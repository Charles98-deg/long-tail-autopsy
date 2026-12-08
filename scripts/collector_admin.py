#!/usr/bin/env python3
"""Owner-side setup for the hosted collector. Never prints a password.

  rotate  make new passwords, keep them in ~/.collector_secret (0600), set the
          database login and the two function secrets
  call    POST the collector once and print its answer (pooled counts only).
          After switch-on do not use it: the timer must be the only caller
  switch-on  put the password in the database vault and run ops/switch_on.sql

Needs `supabase login`. Reads no .env and runs the CLI from an empty folder so
the CLI cannot pick one up either.
"""
import base64
import hashlib
import hmac
import os
import secrets
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path

REF = "obxkozvwllerfnvrgngh"
POOLER = "aws-0-eu-west-2.pooler.supabase.com:6543"
FUNCTION_URL = f"https://{REF}.supabase.co/functions/v1/collector"
SECRET_FILE = Path.home() / ".collector_secret"
SWITCHED_ON = Path.home() / ".collector_switched_on"
SUPABASE = [str(Path.home() / ".bun/bin/bunx"), "supabase@3.5.0"]
ENV = {**os.environ, "DO_NOT_TRACK": "1", "SUPABASE_TELEMETRY_DISABLED": "1"}


def scram_verifier(password: str, salt: bytes, iterations: int = 4096) -> str:
    """PostgreSQL's stored form, so the password itself is never sent as SQL."""
    salted = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, iterations)
    client = hmac.new(salted, b"Client Key", "sha256").digest()
    server = hmac.new(salted, b"Server Key", "sha256").digest()
    b64 = lambda raw: base64.b64encode(raw).decode()
    return f"SCRAM-SHA-256${iterations}:{b64(salt)}${b64(hashlib.sha256(client).digest())}:{b64(server)}"


def write_private(path: Path, text: str) -> None:
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as handle:
        os.fchmod(handle.fileno(), 0o600)
        handle.write(text)


def read_secret(name: str) -> str:
    for line in SECRET_FILE.read_text().splitlines():
        key, _, value = line.partition("=")
        if key == name:
            return value
    raise SystemExit(f"{name} is not in {SECRET_FILE}; run rotate first")


def cli(folder: str, *args: str) -> str:
    done = subprocess.run([*SUPABASE, *args], cwd=folder, env=ENV, stdin=subprocess.DEVNULL,
                          capture_output=True, text=True, timeout=240)
    if done.returncode != 0:
        # CLI errors can quote the statement, so show only the command name.
        raise SystemExit(f"supabase {' '.join(args[:2])} failed (exit {done.returncode})")
    return done.stdout


def rotate() -> None:
    gate, login = secrets.token_hex(32), secrets.token_hex(32)
    write_private(SECRET_FILE, f"COLLECTOR_SECRET={gate}\nCOLLECTOR_WRITER_PASSWORD={login}\n")
    with tempfile.TemporaryDirectory() as folder:
        sql = Path(folder) / "login.sql"
        write_private(sql, "alter role collector_writer login password "
                           f"'{scram_verifier(login, secrets.token_bytes(16))}' connection limit 4;\n")
        cli(folder, "db", "query", f"--remote={REF}", "--file", str(sql), "--yes")
        print("database login: set")
        env_file = Path(folder) / "function.env"
        db_url = f"postgresql://collector_writer.{REF}:{login}@{POOLER}/postgres"
        write_private(env_file, f"COLLECTOR_SECRET={gate}\nCOLLECTOR_DB_URL={db_url}\n")
        cli(folder, "secrets", "set", f"--remote={REF}", "--env-file", str(env_file), "--yes")
        print("function secrets: set")
        # The timer sends the vault copy: leave it behind and every run is refused.
        vault = Path(folder) / "vault.sql"
        write_private(vault, vault_sql(gate))
        cli(folder, "db", "query", f"--remote={REF}", "--file", str(vault), "--yes")
        print("vault: set")


def call() -> None:
    if SWITCHED_ON.exists():
        raise SystemExit("the timer is switched on and must be the only caller")
    request = urllib.request.Request(FUNCTION_URL, method="POST",
                                     headers={"x-collector-secret": read_secret("COLLECTOR_SECRET")})
    try:
        with urllib.request.urlopen(request, timeout=160) as response:
            print(f"HTTP {response.status} {response.read().decode()}")
    except urllib.error.HTTPError as error:
        print(f"HTTP {error.code} {error.read().decode()}")


def vault_sql(gate: str) -> str:
    """Create or replace the one vault entry. The value must be our own hex."""
    if len(gate) != 64 or set(gate) - set("0123456789abcdef"):
        raise SystemExit("the stored password is not 64 hex characters; run rotate")
    return ("select case when exists (select 1 from vault.secrets where name = 'collector_secret')\n"
            f"  then vault.update_secret((select id from vault.secrets where name = 'collector_secret'), '{gate}')::text\n"
            f"  else vault.create_secret('{gate}', 'collector_secret')::text end is not null as stored;\n")


def switch_on() -> None:
    with tempfile.TemporaryDirectory() as folder:
        sql = Path(folder) / "vault.sql"
        write_private(sql, vault_sql(read_secret("COLLECTOR_SECRET")))
        cli(folder, "db", "query", f"--remote={REF}", "--file", str(sql), "--yes")
        print("vault: set")
        ops = Path(__file__).resolve().parents[1] / "supabase" / "ops" / "switch_on.sql"
        cli(folder, "db", "query", f"--remote={REF}", "--file", str(ops), "--yes")
        write_private(SWITCHED_ON, "")
        print("timer: on")


if __name__ == "__main__":
    command = {"rotate": rotate, "call": call, "switch-on": switch_on}.get(sys.argv[1] if len(sys.argv) > 1 else "")
    if not command:
        raise SystemExit(__doc__)
    command()
