"""Stdlib .env reader. The key is never printed, logged or echoed.

    env = load_env()                      # process env over repo-root .env
    Poller(...).get(path, params, env=env)

- Values live in a RedactedEnv: repr()/str() show names only, never values.
- Parse errors name the line number, never the line content.
- Precedence: real process environment wins over the .env file.
- No interpolation, no command substitution; the file is data, not shell.
"""
from __future__ import annotations

import os
import stat
from pathlib import Path

DEFAULT_PATH = Path(__file__).resolve().parent.parent / ".env"
WANTED = ("COINGECKO_API_KEY", "SOURCE", "DATA_DIR")


class EnvFileError(ValueError):
    pass


class RedactedEnv(dict):
    """A dict that refuses to show its values when printed or logged."""

    def __repr__(self) -> str:
        return f"<RedactedEnv names={sorted(self)}>"

    __str__ = __repr__


def parse_env(text: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for n, raw in enumerate(text.splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[7:].lstrip()
        if "=" not in line:
            raise EnvFileError(f"line {n}: expected NAME=value")
        name, _, val = line.partition("=")
        name, val = name.strip(), val.strip()
        if not name.replace("_", "").isalnum() or name[0].isdigit():
            raise EnvFileError(f"line {n}: bad variable name")
        if val[:1] in ("'", '"'):
            q = val[0]
            end = val.find(q, 1)
            if end == -1:
                raise EnvFileError(f"line {n}: unterminated quote")
            val = val[1:end]
        else:
            cut = val.find(" #")
            if cut != -1:
                val = val[:cut].rstrip()
        out[name] = val
    return out


def file_mode_warning(path: Path) -> str | None:
    """A warning string when the file is readable by group or others, else None."""
    try:
        mode = stat.S_IMODE(os.stat(path).st_mode)
    except OSError:
        return None
    if mode & (stat.S_IRWXG | stat.S_IRWXO):
        return f"{path.name} is mode {mode:03o}; run: chmod 600 {path.name}"
    return None


def load_env(path: Path | str | None = None, environ=os.environ, names=WANTED) -> RedactedEnv:
    """Return the wanted names, process environment first, then the .env file."""
    p = Path(path) if path is not None else DEFAULT_PATH
    from_file: dict[str, str] = {}
    if p.is_file():
        from_file = parse_env(p.read_text())
    env = RedactedEnv()
    for name in names:
        val = environ.get(name) or from_file.get(name)
        if val:
            env[name] = val.strip()
    return env
