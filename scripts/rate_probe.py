"""2-minute probe: can this machine call Coingecko's keyless Solana endpoint ~1/min?

    python scripts/rate_probe.py

Makes 10 calls, 13 seconds apart (about 4.6 calls/min, just under the documented
keyless ceiling of ~5/min), prints one line per call, saves the first good response
to probe_sample.json, and checks the fields the study depends on.
No API key is used or needed. Stdlib only.
"""
import json
import time
import urllib.error
import urllib.request

URL = ("https://api.geckoterminal.com/api/v2/networks/solana/trending_pools"
       "?duration=24h&page=1&include=base_token,quote_token,dex")
CALLS, GAP_S = 10, 13
NEEDED = ["address", "name", "pool_created_at", "reserve_in_usd", "volume_usd", "transactions"]

ok = bad = 0
sample_saved = False
for i in range(1, CALLS + 1):
    t = time.time()
    try:
        req = urllib.request.Request(URL, headers={"accept": "application/json"})
        with urllib.request.urlopen(req, timeout=30) as r:
            status, body = r.status, r.read()
    except urllib.error.HTTPError as e:
        status, body = e.code, b""
    except Exception as e:  # DNS, timeout, proxy
        status, body = 0, b""
        print(f"call {i:2d}: NETWORK ERROR {type(e).__name__}: {e}")
    line = f"call {i:2d}: status {status} in {time.time() - t:4.1f}s"
    if status == 200:
        ok += 1
        data = json.loads(body).get("data", [])
        line += f", {len(data)} pools"
        if data and not sample_saved:
            attrs = data[0].get("attributes", {})
            missing = [k for k in NEEDED if k not in attrs]
            line += f", missing fields: {missing or 'none'}"
            with open("probe_sample.json", "wb") as f:
                f.write(body)
            sample_saved = True
    else:
        bad += 1
    print(line, flush=True)
    if i < CALLS:
        time.sleep(GAP_S)

print(f"\nRESULT: {ok} ok, {bad} failed out of {CALLS}")
print("429 = too fast or shared IP is throttled; 0 = no connection; 200 = fine.")
if sample_saved:
    print("Saved probe_sample.json (public market data, no secrets). Send it to Claude.")
