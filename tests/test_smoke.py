"""scripts/smoke.sh against a made-up site and API on this machine."""
import json
import subprocess
import threading
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest

SMOKE = Path(__file__).parents[1] / "scripts" / "smoke.sh"
NOW = "2026-12-09T12:00:00+00:00"


@pytest.fixture
def world():
    state = {
        "status": {"last_run_at": "2026-12-09T11:45:30+00:00", "last_status": "ok",
                   "high_alerts_1h": 0, "brake_stopped": False},
        "result": [], "private": 406, "page": "<footer>Powered by CoinGecko</footer>",
    }

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path.startswith("/rest/v1/status_v"):
                code, body = 200, json.dumps([state["status"]] if state["status"] else [])
            elif self.path.startswith("/rest/v1/result_v"):
                code, body = 200, json.dumps(state["result"])
            elif self.path.startswith("/rest/v1/events"):
                code, body = state["private"], "{}"
            else:
                code, body = 200, state["page"]
            self.send_response(code)
            self.end_headers()
            self.wfile.write(body.encode())

        def log_message(self, *args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"

    def run(now=NOW):
        env = {"PATH": "/usr/bin:/bin", "SMOKE_API": base, "SMOKE_KEY": "test", "SMOKE_SITE": base + "/",
               "SMOKE_NOW": now}
        return subprocess.run(["bash", str(SMOKE)], env=env, capture_output=True, text=True, timeout=60)

    yield state, run
    server.shutdown()


def test_all_green(world):
    _, run = world
    done = run()
    assert done.returncode == 0, done.stdout + done.stderr
    assert done.stdout.count("PASS") == 4 and "FAIL" not in done.stdout


@pytest.mark.parametrize("key,value,word", [
    ("status", {"last_run_at": "2026-12-09T11:39:00+00:00", "last_status": "ok", "high_alerts_1h": 0, "brake_stopped": False}, "heartbeat"),
    ("status", {"last_run_at": "2026-12-09T11:45:30+00:00", "last_status": "partial", "high_alerts_1h": 0, "brake_stopped": False}, "heartbeat"),
    ("status", {"last_run_at": "2026-12-09T11:45:30+00:00", "last_status": "ok", "high_alerts_1h": 2, "brake_stopped": False}, "heartbeat"),
    ("status", {"last_run_at": "2026-12-09T11:45:30+00:00", "last_status": "ok", "high_alerts_1h": 0, "brake_stopped": True}, "heartbeat"),
    ("status", None, "heartbeat"),
    ("result", [{"difference": 0.1}], "result hidden"),
    ("private", 200, "private tables"),
    ("page", "<html>nothing</html>", "site"),
])
def test_each_fault_fails(world, key, value, word):
    state, run = world
    state[key] = value
    done = run()
    assert done.returncode == 1
    assert f"FAIL {word}" in done.stdout, done.stdout


def test_after_the_study_the_timer_is_off_and_the_result_is_public(world):
    state, run = world
    state["result"] = [{"difference": 0.1}]
    done = run("2026-12-31T09:00:00+00:00")
    assert done.returncode == 0, done.stdout
    assert done.stdout.count("SKIP") == 2
