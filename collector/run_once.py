"""One collection tick: trending pages 1-2 (24h list). Fails loudly on schema drift.

    SOURCE=keyless python -m collector.run_once
    SOURCE=pro COINGECKO_API_KEY=... python -m collector.run_once
"""
import os
import sys
from pathlib import Path

from collector.poll import Poller
from collector.schema import SchemaError, parse_pool_list


def main() -> int:
    source = os.environ.get("SOURCE", "keyless")
    p = Poller(Path(os.environ.get("DATA_DIR", "data")), source)
    rows = []
    for page in (1, 2):
        body = p.get("/networks/solana/trending_pools",
                     {"duration": "24h", "page": page, "include": "base_token,quote_token,dex"})
        if body is None:
            print(f"page {page}: request failed (see data/polls.jsonl)", file=sys.stderr)
            return 1
        try:
            rows += parse_pool_list(body)
        except SchemaError as e:
            print(f"SCHEMA DRIFT on page {page}: {e}", file=sys.stderr)
            return 2
    print(f"ok source={source} pools={len(rows)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
