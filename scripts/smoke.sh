#!/usr/bin/env bash
# Is the live study healthy? Uses only what any visitor can use.
# Exit 1 if anything fails. SMOKE_* variables exist for the tests.
set -uo pipefail
here=$(cd "$(dirname "$0")" && pwd)
config="$here/../site/config.js"
API=${SMOKE_API:-$(sed -n 's/^export const SUPABASE_URL = "\(.*\)";/\1/p' "$config")}
KEY=${SMOKE_KEY:-$(sed -n 's/^export const SUPABASE_KEY = "\(.*\)";/\1/p' "$config")}
SITE=${SMOKE_SITE:-$(cat "$here/site_url.txt" 2>/dev/null)}
export SMOKE_NOW=${SMOKE_NOW:-$(date -u +%Y-%m-%dT%H:%M:%S+00:00)}
failed=0
fail() { echo "FAIL $1: $2"; failed=1; }
get() { curl -s -m 30 -H "apikey: $KEY" "$API/rest/v1/$1"; }
before() { [ "$(date -u -d "$SMOKE_NOW" +%s)" -lt "$(date -u -d "$1" +%s)" ]; }

# 1. The watcher ran in the last 20 minutes and was healthy. It stops 31 Dec (window 2).
if before 2026-12-31T01:10:00Z; then
  if out=$(get "status_v?select=last_run_at,last_status,high_alerts_1h,brake_stopped" | python3 -c '
import json, os, sys
from datetime import datetime
rows = json.load(sys.stdin)
if not isinstance(rows, list) or not rows:
    sys.exit("no scheduled run on record")
r = rows[0]
age = (datetime.fromisoformat(os.environ["SMOKE_NOW"]) - datetime.fromisoformat(r["last_run_at"])).total_seconds() / 60
line = "last run %s (%.0f min ago), %s, serious alerts %d, brake %s" % (
    r["last_run_at"], age, r["last_status"], r["high_alerts_1h"], "ON" if r["brake_stopped"] else "off")
if age >= 20 or r["last_status"] != "ok" or r["high_alerts_1h"] or r["brake_stopped"]:
    sys.exit(line)
print(line)' 2>&1); then echo "PASS heartbeat: $out"; else fail heartbeat "$(echo "$out" | tail -1)"; fi
else
  echo "SKIP heartbeat: the watcher stops on 31 Dec 01:10 UTC"
fi

# 2. The overall result is invisible until the reveal time.
if before 2026-12-15T01:15:00Z; then
  body=$(get "result_v?select=difference")
  if [ "$body" = "[]" ]; then echo "PASS result hidden: the public key gets no row"
  else fail "result hidden" "the public key got something back"; fi
else
  echo "SKIP result hidden: past the reveal time"
fi

# 3. The private tables cannot be reached.
code=$(curl -s -m 30 -o /dev/null -w '%{http_code}' -H "apikey: $KEY" -H 'Accept-Profile: collector' "$API/rest/v1/events?select=event_id&limit=1")
case "$code" in
  401|403|404|406) echo "PASS private tables: refused with HTTP $code" ;;
  *) fail "private tables" "expected a refusal, got HTTP $code" ;;
esac

# 4. The website is up and credits CoinGecko in the page itself.
if [ -z "$SITE" ]; then fail site "no site address in scripts/site_url.txt"
elif page=$(curl -sSf -m 30 -L "$SITE" 2>&1) && grep -q "Powered by CoinGecko" <<<"$page"; then
  echo "PASS site: $SITE shows \"Powered by CoinGecko\""
else fail site "$SITE did not load or lacks \"Powered by CoinGecko\""; fi

exit $failed
