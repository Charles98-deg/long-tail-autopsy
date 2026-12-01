"""Check the Coingecko key without ever printing it.

    export COINGECKO_API_KEY=...   (or put it in .env and `set -a; . ./.env; set +a`)
    python scripts/check_key.py

Calls GET https://pro-api.coingecko.com/api/v3/key (header x-cg-pro-api-key).
Prints only whitelisted, non-secret fields so we can confirm plan and limits.
Exit codes: 0 ok, 2 no key in env, 3 request failed / non-200, 4 unexpected body.
"""
import json
import os
import sys
import urllib.error
import urllib.request

URL = "https://pro-api.coingecko.com/api/v3/key"
# Field names in the /key response are NOT verified by us; print any key whose name
# matches these hints, plus the list of all top-level field names (names only).
SHOW_HINTS = ("plan", "rate", "limit", "credit", "usage", "call", "monthly", "remaining")


def fetch(key: str):
    req = urllib.request.Request(URL, headers={"x-cg-pro-api-key": key, "accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()
    except OSError:
        return 0, b""


def summarize(body: dict, key: str) -> list[str]:
    lines = [f"top-level fields: {sorted(body)}"]
    for k, v in body.items():
        if any(h in k.lower() for h in SHOW_HINTS) and not isinstance(v, (dict, list)):
            lines.append(f"{k}: {v}")
        elif isinstance(v, dict):
            for k2, v2 in v.items():
                if any(h in (k + k2).lower() for h in SHOW_HINTS) and not isinstance(v2, (dict, list)):
                    lines.append(f"{k}.{k2}: {v2}")
    return [ln.replace(key, "<redacted>") for ln in lines]


def main(fetch_fn=fetch, env=os.environ) -> int:
    key = env.get("COINGECKO_API_KEY", "").strip()
    if not key:
        print("COINGECKO_API_KEY is not set in the environment.", file=sys.stderr)
        return 2
    status, raw = fetch_fn(key)
    if status != 200:
        print(f"request failed: HTTP {status} (0 = network error). Body not printed.", file=sys.stderr)
        return 3
    try:
        body = json.loads(raw)
        assert isinstance(body, dict)
    except (ValueError, AssertionError):
        print("unexpected response body (not a JSON object).", file=sys.stderr)
        return 4
    print("\n".join(summarize(body, key)))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
