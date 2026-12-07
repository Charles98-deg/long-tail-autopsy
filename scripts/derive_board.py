"""Derive site/data/board.json from the newest stored trending sweep.

    python scripts/derive_board.py [--raw data/raw/networks_solana_trending_pools]
                                   [--out site/data/board.json] [--limit 40]

Reads only the private raw store (never the network, never the key). Every number is
parsed with Decimal from the exact stored response bytes (the .raw files), after the
bytes are checked against the SHA-256 recorded at fetch time. Missing or unreadable
values are shown as a dash with a reason; nothing is coerced or invented.
Exit codes: 0 ok, 2 no usable sweep, 3 hash mismatch, 4 response shape not as expected.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
from datetime import datetime, timezone
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from email.utils import parsedate_to_datetime
from pathlib import Path

DASH = "—"
SNAPSHOT_ONLY = "Snapshot only"   # owner decision 2 Dec: until S exists (full collector live), no pool is "Tracking"
MAX_AGE_S = 48 * 3600     # METHODOLOGY L85: age at t0 at most 48 h
SWEEP_WINDOW_S = 600  # pages fetched within 10 minutes of the newest page form one sweep
MAJOR_TOKENS_PATH = Path(__file__).resolve().parent.parent / "config" / "major_tokens.json"


def load_major_mints(path: Path | None = None) -> frozenset[str]:
    """Return the set of major SOL/stablecoin/LST base-token mints from config/major_tokens.json."""
    target = Path(path) if path is not None else MAJOR_TOKENS_PATH
    if not target.is_file():
        raise BoardError(f"major token list not found: {target.name}", 4)
    data = json.loads(target.read_text())
    mints: set[str] = set()
    for group in ("wrapped_sol", "stablecoins", "liquid_staking"):
        for mint in data.get(group) or []:
            if isinstance(mint, str) and mint:
                mints.add(mint)
    return frozenset(mints)


def strip_network_prefix(token_id: str | None) -> str | None:
    """Strip network prefix (e.g. 'solana_<mint>' -> '<mint>')."""
    if not isinstance(token_id, str) or not token_id:
        return None
    return token_id.split("_", 1)[1] if "_" in token_id else token_id


class BoardError(Exception):
    def __init__(self, msg: str, code: int):
        super().__init__(msg)
        self.code = code


# -- formatting ---------------------------------------------------------------
def _q(x: Decimal, places: str) -> Decimal:
    return x.quantize(Decimal(places), rounding=ROUND_HALF_UP)


def fmt_usd(v: Decimal | None) -> str:
    """Display only. The exact value ships alongside in board.json."""
    if v is None:
        return DASH
    if v < 0:
        return DASH
    if v == 0:
        return "$0"
    if v < Decimal("0.01"):
        return "<$0.01"
    if v < 1000:
        return f"${_q(v, '0.01'):,}"
    if v < Decimal("1000000") and _q(v, "1") < Decimal("1000000"):   # round first: 999,999.5 is $1.00M
        return f"${_q(v, '1'):,}"
    if v < Decimal("1000000000") and _q(v / Decimal("1000000"), "0.01") < Decimal("1000"):
        return f"${_q(v / Decimal('1000000'), '0.01')}M"            # 999,999,999 is $1.00B, not $1000.00M
    return f"${_q(v / Decimal('1000000000'), '0.01')}B"


def fmt_age(seconds: int | None) -> str:
    if seconds is None or seconds < 0:
        return DASH
    if seconds < 60:
        return f"{seconds}s"
    if seconds < 3600:
        return f"{seconds // 60}m"
    if seconds < 86400:
        h, m = divmod(seconds // 60, 60)
        return f"{h}h {m}m"
    d, rem = divmod(seconds, 86400)
    return f"{d}d {rem // 3600}h"


# -- parsing ------------------------------------------------------------------
def _dec(v) -> tuple[Decimal | None, str | None]:
    """(value, reason-if-missing). Strings and JSON numbers both go through Decimal."""
    if v is None:
        return None, "missing in the API response"
    if isinstance(v, bool):
        return None, f"unexpected type {type(v).__name__}"
    try:
        d = v if isinstance(v, Decimal) else Decimal(str(v).strip())
    except (InvalidOperation, ValueError):
        return None, "not a number in the API response"
    if not d.is_finite():
        return None, "not a finite number in the API response"
    return d, None


def _get(d, path: str):
    cur = d
    for part in path.split("."):
        if not isinstance(cur, dict) or part not in cur:
            return None
        cur = cur[part]
    return cur


def _parse_iso(s) -> datetime | None:
    if not isinstance(s, str):
        return None
    try:
        dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def derive_pool(
    item: dict,
    rank: int,
    snapshot: datetime,
    dex_names: dict | None = None,
    major_mints: frozenset[str] | set[str] | None = None,
) -> dict:
    a = item.get("attributes") if isinstance(item, dict) else None
    if not isinstance(a, dict):
        raise BoardError(f"rank {rank}: pool has no attributes object", 4)
    if major_mints is None:
        major_mints = load_major_mints()
    liq, liq_why = _dec(a.get("reserve_in_usd"))
    vol, vol_why = _dec(_get(a, "volume_usd.h24"))
    if liq is not None and liq < 0 and liq_why is None:
        liq_why = "negative value in the API response"
    if vol is not None and vol < 0 and vol_why is None:
        vol_why = "negative value in the API response"
    created = _parse_iso(a.get("pool_created_at"))
    age = int((snapshot - created).total_seconds()) if created else None
    age_why = None
    if created is None:
        age_why = "pool_created_at missing or unreadable"
    elif age < 0:
        age, age_why = None, "pool_created_at is after the snapshot time"
    addr = a.get("address")
    name = a.get("name")
    status, status_reason = SNAPSHOT_ONLY, None
    # PRODUCT.md rule 2 (decided 2 Dec): L85 rules that come from t0 data apply during the blackout.
    # "Created after S" and burn-in need collector history this one sweep lacks, so they are judged in tracker/export.
    if age is not None and age > MAX_AGE_S:
        status, status_reason = "Not in study", "more than 48 hours old at the snapshot"
    elif liq is None or liq <= 0:
        status, status_reason = "Not in study", "liquidity at the snapshot was missing, 0 or negative"
    elif a.get("launchpad_details") and a["launchpad_details"].get("completed") is not True:
        status, status_reason = "Not in study", "non-graduated bonding-curve pool"
    else:
        base_mint = strip_network_prefix(_get(item, "relationships.base_token.data.id"))
        if base_mint and base_mint in major_mints:
            status, status_reason = "Not in study", "major pair (base token is SOL, stablecoin or LST)"
    dex = _get(item, "relationships.dex.data.id")
    return {
        "rank": rank,
        "name": name if isinstance(name, str) and name else DASH,
        "dex": (dex_names or {}).get(dex) or (dex if isinstance(dex, str) and dex else DASH),
        "dex_id": dex if isinstance(dex, str) and dex else None,
        "address": addr if isinstance(addr, str) and addr else None,
        "solscan_url": f"https://solscan.io/account/{addr}" if isinstance(addr, str) and addr else None,
        "pool_created_at": _iso(created) if created else None,
        "age_seconds": age,
        "age_display": fmt_age(age),
        "age_note": age_why,
        "liquidity_usd": format(liq, "f") if liq is not None else None,
        "liquidity_display": fmt_usd(liq),
        "liquidity_note": liq_why,
        "volume_h24_usd": format(vol, "f") if vol is not None else None,
        "volume_h24_display": fmt_usd(vol),
        "volume_h24_note": vol_why,
        "status": status,
        "status_reason": status_reason,
    }


# -- choosing the sweep ---------------------------------------------------------
def _sha(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def load_envelopes(raw_dir: Path) -> list[dict]:
    out = []
    for f in sorted(raw_dir.rglob("*.json")):
        try:
            env = json.loads(f.read_text())
        except (OSError, ValueError):
            continue
        if not isinstance(env, dict) or "sha256" not in env or "fetched_at" not in env:
            continue
        if (env.get("params") or {}).get("duration") != "24h":
            continue
        env["_raw_path"] = f.with_suffix(".raw")
        env["_fetched"] = _parse_iso(env["fetched_at"])
        if env["_fetched"] is not None:
            out.append(env)
    return out


def pick_sweep(envs: list[dict]) -> list[dict]:
    if not envs:
        raise BoardError("no trending-pool responses found in the raw store", 2)
    newest = max(e["_fetched"] for e in envs)
    recent = [e for e in envs if (newest - e["_fetched"]).total_seconds() <= SWEEP_WINDOW_S]
    by_page: dict[int, dict] = {}
    for e in sorted(recent, key=lambda e: e["_fetched"]):
        page = (e.get("params") or {}).get("page")
        if isinstance(page, int):
            by_page[page] = e
    pages = sorted(by_page)
    if not pages or pages[0] != 1 or pages != list(range(1, pages[-1] + 1)):
        raise BoardError(f"sweep pages are not contiguous from 1: {pages}", 2)
    return [by_page[p] for p in pages]


def response_time(env: dict) -> tuple[datetime, str]:
    d = (env.get("response_headers") or {}).get("date")
    if d:
        try:
            dt = parsedate_to_datetime(d)
            return (dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)), "response Date header"
        except (TypeError, ValueError):
            pass
    return env["_fetched"], "fetch time (no usable Date header)"


def build_board(raw_dir: Path, limit: int = 40) -> dict:
    sweep = pick_sweep(load_envelopes(raw_dir))
    times, sources, shas, pools = [], set(), [], []
    parsed_pages = []
    dex_names: dict[str, str] = {}   # dex id -> display name, from the response's own "included"
    for env in sweep:
        raw_path = env["_raw_path"]
        try:
            raw = raw_path.read_bytes()
        except OSError:
            raise BoardError(f"raw bytes missing for page {env['params'].get('page')}", 2)
        if _sha(raw) != env["sha256"]:
            raise BoardError(f"SHA-256 mismatch for page {env['params'].get('page')}", 3)
        body = json.loads(raw.decode("utf-8"), parse_float=Decimal, parse_int=Decimal)
        data = body.get("data") if isinstance(body, dict) else None
        if not isinstance(data, list):
            raise BoardError("response has no 'data' list", 4)
        t, src = response_time(env)
        times.append(t)
        sources.add(src)
        shas.append({"page": env["params"]["page"], "sha256": env["sha256"]})
        parsed_pages.append(data)
        for inc in body.get("included") or []:
            if isinstance(inc, dict) and inc.get("type") == "dex":
                n = _get(inc, "attributes.name")
                if isinstance(n, str) and n and isinstance(inc.get("id"), str):
                    dex_names[inc["id"]] = n
    major_mints = load_major_mints()
    snapshot = min(times)  # the oldest page: the staleness clock starts there
    rank = 0
    for data in parsed_pages:
        for item in data:
            rank += 1
            if rank > limit:
                break
            pools.append(derive_pool(item, rank, snapshot, dex_names, major_mints=major_mints))
    return {
        "schema": 1,
        "network": "solana",
        "list": "trending_pools, duration=24h",
        "source": sweep[0].get("source"),
        "snapshot_utc": _iso(snapshot),
        "snapshot_time_from": sorted(sources),
        "pages": shas,
        "pool_count": len(pools),
        "status_counts": {s: sum(1 for p in pools if p["status"] == s) for s in (SNAPSHOT_ONLY, "Not in study")},
        "missing": {k: sum(1 for p in pools if p[k] is None)
                    for k in ("liquidity_usd", "volume_h24_usd", "age_seconds", "address")},
        "pools": pools,
    }


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", default="data/raw/networks_solana_trending_pools")
    ap.add_argument("--out", default="site/data/board.json")
    ap.add_argument("--limit", type=int, default=40)
    args = ap.parse_args(argv)
    try:
        board = build_board(Path(args.raw), args.limit)
    except BoardError as e:
        print(f"derive_board: {e}", file=sys.stderr)
        return e.code
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_suffix(".tmp")
    tmp.write_text(json.dumps(board, indent=1, ensure_ascii=False) + "\n")
    os.replace(tmp, out)
    print(f"ok: {board['pool_count']} pools, snapshot {board['snapshot_utc']}, wrote {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
