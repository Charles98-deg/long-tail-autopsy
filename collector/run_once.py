"""One collection tick. Fails loudly on schema drift.

    python -m collector.run_once trending   # trending pools, 24h list, pages 1-10
    python -m collector.run_once frame      # new_pools (control frame), pages 1-10

Env: SOURCE=pro|keyless (default pro), COINGECKO_API_KEY (pro only), DATA_DIR (default data).
Primary study definition uses trending pages 1-2 only; pages 3-10 are kept for sensitivity.
"""
import os
import sys
from pathlib import Path

from collector.poll import Poller
from collector.schema import SchemaError, parse_pool_list

ENDPOINTS = {
    "trending": ("/networks/solana/trending_pools", {"duration": "24h"}),
    "frame": ("/networks/solana/new_pools", {}),
}


def collect(poller: Poller, kind: str, max_pages: int = 10):
    """Return (rows, status). status: 0 ok, 1 request failed, 2 schema drift."""
    path, base = ENDPOINTS[kind]
    rows = []
    for page in range(1, max_pages + 1):
        body = poller.get(path, {**base, "page": page, "include": "base_token,quote_token,dex"})
        if body is None:
            return rows, 1
        try:
            page_rows = parse_pool_list(body)
        except SchemaError as e:
            print(f"SCHEMA DRIFT on {kind} page {page}: {e}", file=sys.stderr)
            return rows, 2
        if not page_rows:
            break
        rows += page_rows
    return rows, 0


def main(argv) -> int:
    kind = argv[1] if len(argv) > 1 else "trending"
    if kind not in ENDPOINTS:
        print(f"usage: run_once.py [{'|'.join(ENDPOINTS)}]", file=sys.stderr)
        return 64
    source = os.environ.get("SOURCE", "pro")
    p = Poller(Path(os.environ.get("DATA_DIR", "data")), source)
    rows, status = collect(p, kind)
    if status:
        print(f"{kind}: failed with status {status} (see data/polls.jsonl)", file=sys.stderr)
        return status
    print(f"ok kind={kind} source={source} pools={len(rows)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
