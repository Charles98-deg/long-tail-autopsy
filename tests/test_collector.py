"""Collector contract tests. The fixture mirrors the Coingecko docs EXAMPLE
(an ETH pool), not real Solana data. A real Solana response is still unseen."""
import copy
import json
from datetime import datetime, timedelta, timezone

import pytest

from collector.poll import Poller, build_request, find_gaps
from collector.schema import SchemaError, parse_pool, parse_pool_list

DOC_EXAMPLE_POOL = {
    "id": "eth_0x76a411f14a704099ba476ce8dffc288a53295218",
    "type": "pool",
    "attributes": {
        "address": "0x76a411f14a704099ba476ce8dffc288a53295218",
        "name": "ASTEROID / WETH",
        "pool_created_at": "2024-09-10T10:18:23Z",
        "transactions": {"h1": {"buys": 218, "sells": 174, "buyers": 153, "sellers": 116}},
        "volume_usd": {"h1": "471159.035768368", "h24": "7900631.31777918"},
        "reserve_in_usd": "2471711.2255",
    },
    "relationships": {
        "base_token": {"data": {"id": "eth_0xf280", "type": "token"}},
        "quote_token": {"data": {"id": "eth_0xc02a", "type": "token"}},
        "dex": {"data": {"id": "uniswap_v2", "type": "dex"}},
    },
}


def test_parse_pool_ok():
    p = parse_pool(DOC_EXAMPLE_POOL)
    assert p.reserve_in_usd == 2471711.2255
    assert p.tx_h1 == 392 and p.dex_id == "uniswap_v2" and not p.is_bonding_curve


@pytest.mark.parametrize("path", [
    ["attributes", "reserve_in_usd"],
    ["attributes", "pool_created_at"],
    ["attributes", "volume_usd", "h1"],
    ["relationships", "dex", "data", "id"],
])
def test_missing_required_field_fails_loudly(path):
    bad = copy.deepcopy(DOC_EXAMPLE_POOL)
    cur = bad
    for k in path[:-1]:
        cur = cur[k]
    del cur[path[-1]]
    with pytest.raises(SchemaError):
        parse_pool(bad)


def test_non_numeric_or_negative_reserve_rejected():
    for v in ["abc", "-5", "nan"]:
        bad = copy.deepcopy(DOC_EXAMPLE_POOL)
        bad["attributes"]["reserve_in_usd"] = v
        with pytest.raises(SchemaError):
            parse_pool(bad)


def test_bonding_curve_flag():
    p = copy.deepcopy(DOC_EXAMPLE_POOL)
    p["attributes"]["launchpad_details"] = {"graduated": False}
    assert parse_pool(p).is_bonding_curve


def test_list_without_data_rejected():
    with pytest.raises(SchemaError):
        parse_pool_list({"oops": []})


def _poller(tmp_path, responses, key=None):
    calls = []
    it = iter(responses)

    def fetch(url, headers, params):
        calls.append((url, dict(headers), dict(params)))
        return next(it)

    sleeps = []
    t = datetime(2026, 12, 3, 12, 0, 0, tzinfo=timezone.utc)
    return Poller(tmp_path, "keyless" if key is None else "pro", fetch=fetch,
                  sleep=sleeps.append, now=lambda: t, min_interval_s=0.0), calls, sleeps


def test_429_backs_off_then_succeeds(tmp_path):
    body = json.dumps({"data": [DOC_EXAMPLE_POOL]}).encode()
    p, calls, sleeps = _poller(tmp_path, [(429, b""), (429, b""), (200, body)])
    out = p.get("/networks/solana/trending_pools", {"page": 1})
    assert out["data"][0]["id"].startswith("eth_") and len(calls) == 3
    assert len(sleeps) >= 2  # waited between retries


def test_raw_is_saved_with_source_label_and_never_overwritten(tmp_path):
    body = json.dumps({"data": [DOC_EXAMPLE_POOL]}).encode()
    p, _, _ = _poller(tmp_path, [(200, body), (200, body)])
    p.get("/networks/solana/trending_pools")
    p.get("/networks/solana/trending_pools")  # same second + same body -> same file
    files = list((tmp_path / "raw").rglob("*.json"))
    assert len(files) == 1
    env = json.loads(files[0].read_text())
    assert env["source"] == "keyless" and env["body"]["data"][0]["id"]
    assert len((tmp_path / "polls.jsonl").read_text().splitlines()) == 2


def test_api_key_never_written_to_disk(tmp_path):
    body = json.dumps({"data": []}).encode()
    seen = {}

    def fetch(url, headers, params):
        seen.update(headers)
        return 200, body

    p = Poller(tmp_path, "pro", fetch=fetch, sleep=lambda s: None, min_interval_s=0.0,
               now=lambda: datetime(2026, 12, 3, tzinfo=timezone.utc))
    p.get("/networks/solana/trending_pools", env={"COINGECKO_API_KEY": "SECRET-123"})
    assert seen["x-cg-pro-api-key"] == "SECRET-123"
    for f in tmp_path.rglob("*"):
        if f.is_file():
            assert "SECRET-123" not in f.read_text()


def test_pro_without_key_fails():
    with pytest.raises(RuntimeError):
        build_request("pro", "/networks/solana/trending_pools", {}, env={})


def test_failed_poll_returns_none_and_is_logged(tmp_path):
    p, _, _ = _poller(tmp_path, [(404, b"")])
    assert p.get("/networks/solana/trending_pools") is None
    assert '"status": 404' in (tmp_path / "polls.jsonl").read_text()
    assert not (tmp_path / "raw").exists()


def test_find_gaps():
    t0 = datetime(2026, 12, 3, 12, 0, tzinfo=timezone.utc)
    ts = [t0 + timedelta(minutes=m) for m in (0, 5, 10, 40, 45)]
    assert find_gaps(ts, 15 * 60) == [(ts[2], ts[3])]


def test_network_error_status_zero_is_retried_then_logged(tmp_path):
    p, calls, sleeps = _poller(tmp_path, [(0, b"")] * 6)
    assert p.get("/networks/solana/trending_pools") is None
    assert len(calls) == 6  # 1 try + max_retries
    assert '"status": 0' in (tmp_path / "polls.jsonl").read_text()
