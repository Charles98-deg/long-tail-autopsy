"""Collector core: immutable raw storage, backoff, gap log. No network in tests.

Two sources (docs/keyless-public-api and reference pages):
  keyless : https://api.geckoterminal.com/api/v2/networks/{net}/...   (no header)
            documented ~5 calls/min per shared IP, 'not suitable for scheduled
            polling' -> bridge only, pace slowly, label every snapshot.
  pro     : https://pro-api.coingecko.com/api/v3/onchain/networks/{net}/...
            header x-cg-pro-api-key (from env; NEVER written to disk).
"""
from __future__ import annotations

import hashlib
import json
import os
import random
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

KEYLESS_BASE = "https://api.geckoterminal.com/api/v2"
PRO_BASE = "https://pro-api.coingecko.com/api/v3/onchain"

# A fetch returns (status, body) or (status, body, response_headers).
Fetch = Callable[[str, dict, dict], tuple]


def build_request(source: str, path: str, params: dict, env=os.environ):
    """path like '/networks/solana/trending_pools' (keyless form)."""
    if source == "keyless":
        return KEYLESS_BASE + path, {"accept": "application/json"}, params
    if source == "pro":
        key = env.get("COINGECKO_API_KEY")
        if not key:
            raise RuntimeError("COINGECKO_API_KEY not set")
        return PRO_BASE + path, {"accept": "application/json", "x-cg-pro-api-key": key}, params
    raise ValueError(source)


def default_fetch(url: str, headers: dict, params: dict) -> tuple[int, bytes, dict]:  # pragma: no cover
    import urllib.error
    import urllib.parse
    import urllib.request
    q = urllib.parse.urlencode(params)
    req = urllib.request.Request(url + ("?" + q if q else ""), headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.read(), {k.lower(): v for k, v in r.headers.items()}
    except urllib.error.HTTPError as e:
        return e.code, e.read(), {k.lower(): v for k, v in e.headers.items()}
    except OSError:  # DNS, proxy, timeout: a failed poll, not a crash
        return 0, b"", {}


@dataclass
class Poller:
    root: Path
    source: str
    fetch: Fetch = default_fetch
    sleep: Callable[[float], None] = time.sleep
    max_retries: int = 5
    min_interval_s: float | None = None  # default: keyless 13 s (~5/min ceiling), pro 0.25 s (500 RPM)
    now: Callable[[], datetime] = lambda: datetime.now(timezone.utc)

    def __post_init__(self):
        self.root = Path(self.root)
        self._last = 0.0
        if self.min_interval_s is None:
            self.min_interval_s = 13.0 if self.source == "keyless" else 0.25

    def get(self, path: str, params: dict | None = None, env=os.environ) -> dict | None:
        params = dict(params or {})
        url, headers, params = build_request(self.source, path, params, env)
        status, body, resp_headers = 0, b"", {}
        for attempt in range(self.max_retries + 1):
            wait = self.min_interval_s - (time.monotonic() - self._last)
            if wait > 0:
                self.sleep(wait)
            self._last = time.monotonic()
            got = self.fetch(url, headers, params)
            status, body = got[0], got[1]
            resp_headers = got[2] if len(got) > 2 else {}
            if status in (0, 429) or status >= 500:
                self.sleep(min(300.0, (2 ** attempt) + random.random()))
                continue
            break
        fetched_at = self.now()
        self._log(fetched_at, path, params, status, len(body))
        if status != 200:
            return None
        secrets = [v for k, v in headers.items() if k.lower() == "x-cg-pro-api-key" and v]
        self._save_raw(fetched_at, path, params, url, body, _scrub(resp_headers, secrets))
        return json.loads(body)

    # -- storage -----------------------------------------------------------
    def _save_raw(self, ts: datetime, path: str, params: dict, url: str, body: bytes,
                  resp_headers: dict | None = None):
        digest = hashlib.sha256(body).hexdigest()
        envelope = {
            "source": self.source,           # keyless | pro, recorded per snapshot
            "fetched_at": ts.isoformat(),
            "path": path,
            "params": params,
            "url": url,                      # contains no key (key is a header)
            "sha256": digest,
            "response_headers": resp_headers or {},   # response only; request headers are never stored
            "body": json.loads(body),
        }
        d = self.root / "raw" / path.strip("/").replace("/", "_") / ts.strftime("%Y-%m-%d")
        d.mkdir(parents=True, exist_ok=True)
        f = d / f"{ts.strftime('%H%M%S')}_{digest[:8]}.json"
        try:
            with open(f, "x") as fh:         # 'x' = never overwrite: raw is immutable
                json.dump(envelope, fh, separators=(",", ":"))
        except FileExistsError:
            pass                              # idempotent re-run of the same poll
        try:
            with open(f.with_suffix(".raw"), "xb") as fh:   # the exact response bytes; sha256 matches
                fh.write(body)
        except FileExistsError:
            pass

    def _log(self, ts, path, params, status, nbytes):
        self.root.mkdir(parents=True, exist_ok=True)
        with open(self.root / "polls.jsonl", "a") as fh:
            fh.write(json.dumps({"t": ts.isoformat(), "source": self.source, "path": path,
                                 "params": params, "status": status, "bytes": nbytes}) + "\n")


def _scrub(resp_headers: dict, secrets: list[str]) -> dict:
    """Response headers for the private raw store; any value containing a secret is redacted."""
    return {str(k).lower(): ("<redacted>" if any(s in str(v) for s in secrets) else str(v))
            for k, v in (resp_headers or {}).items()}


def find_gaps(poll_times: list[datetime], max_gap_s: float) -> list[tuple[datetime, datetime]]:
    """Return consecutive poll pairs whose spacing exceeds max_gap_s."""
    ts = sorted(poll_times)
    return [(a, b) for a, b in zip(ts, ts[1:]) if (b - a).total_seconds() > max_gap_s]
