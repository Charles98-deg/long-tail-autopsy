"""derive_board tests: synthetic fixtures only (invented names and addresses, no real data)."""
import importlib.util
import json
import pathlib
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest

from collector.poll import Poller

spec = importlib.util.spec_from_file_location("derive_board", pathlib.Path("scripts/derive_board.py"))
db = importlib.util.module_from_spec(spec)
spec.loader.exec_module(db)

GOLDEN = pathlib.Path("tests/golden/board_expected.json")
T0 = datetime(2026, 12, 3, 12, 0, 0, tzinfo=timezone.utc)


def pool(name, addr, created, reserve, vol, dex="synth_dex"):
    a = {"name": name, "pool_created_at": created, "reserve_in_usd": reserve,
         "volume_usd": {"h24": vol}}
    if addr is not None:
        a["address"] = addr
    return {"id": f"solana_{addr}", "type": "pool", "attributes": a,
            "relationships": {"dex": {"data": {"id": dex, "type": "dex"}}}}


PAGE1 = (b'{"data":['
         b'{"id":"s1","attributes":{"name":"SYNTH / SOL","address":"SynthAddr0001","pool_created_at":"2026-12-03T10:45:00Z",'
         b'"reserve_in_usd":"2471711.2255","volume_usd":{"h24":7900631.31777918}},"relationships":{"dex":{"data":{"id":"synth_dex"}}}},'
         b'{"id":"s2","attributes":{"name":"PENNY / SOL","address":"SynthAddr0002","pool_created_at":"2026-12-03T11:59:30Z",'
         b'"reserve_in_usd":"0.42","volume_usd":{"h24":"0.004"}},"relationships":{"dex":{"data":{"id":"synth_dex"}}}},'
         b'{"id":"s3","attributes":{"name":"ZERO / SOL","address":"SynthAddr0003","pool_created_at":"2026-12-01T00:00:00Z",'
         b'"reserve_in_usd":"0","volume_usd":{"h24":"1500000000"}},"relationships":{"dex":{"data":{"id":"other_dex"}}}}'
         b']}')
PAGE2 = (b'{"data":['
         b'{"id":"s4","attributes":{"name":"GAP / SOL","address":"SynthAddr0004","pool_created_at":"2026-12-03T12:30:00Z",'
         b'"reserve_in_usd":null,"volume_usd":{"h24":"abc"}},"relationships":{"dex":{"data":{"id":"synth_dex"}}}},'
         b'{"id":"s5","attributes":{"name":"NOADDR / SOL","pool_created_at":"2026-12-02T11:00:00Z",'
         b'"reserve_in_usd":"999.999","volume_usd":{"h24":"12345.5"}},"relationships":{"dex":{"data":{"id":"synth_dex"}}}}'
         b']}')
HEADERS = {"date": "Thu, 03 Dec 2026 12:00:00 GMT"}


def make_raw(tmp_path, pages=(PAGE1, PAGE2), headers=HEADERS):
    it = iter(pages)
    clock = iter(T0 + timedelta(seconds=i) for i in range(10))
    p = Poller(tmp_path, "pro", fetch=lambda u, h, q: (200, next(it), headers),
               sleep=lambda s: None, now=lambda: next(clock), min_interval_s=0.0)
    for page in range(1, len(pages) + 1):
        p.get("/networks/solana/trending_pools", {"duration": "24h", "page": page},
              env={"COINGECKO_API_KEY": "SYNTHETIC-KEY"})
    return tmp_path / "raw" / "networks_solana_trending_pools"


def test_golden_board(tmp_path):
    board = db.build_board(make_raw(tmp_path))
    got = json.dumps(board, indent=1, ensure_ascii=False, sort_keys=True) + "\n"
    if not GOLDEN.exists():  # first run writes it; review the diff before trusting it
        GOLDEN.write_text(got)
    assert got == GOLDEN.read_text()


def test_decimal_exactness_and_ranks(tmp_path):
    board = db.build_board(make_raw(tmp_path))
    p = board["pools"]
    assert [x["rank"] for x in p] == [1, 2, 3, 4, 5]
    assert p[0]["liquidity_usd"] == "2471711.2255"          # string input, kept exact
    assert p[0]["volume_h24_usd"] == "7900631.31777918"     # JSON number, kept exact (not via float)
    assert p[0]["liquidity_display"] == "$2.47M" and p[0]["age_display"] == "1h 15m"
    assert board["snapshot_utc"] == "2026-12-03T12:00:00Z"
    assert board["snapshot_time_from"] == ["response Date header"]


def test_missing_values_show_a_dash_and_a_reason(tmp_path):
    p = db.build_board(make_raw(tmp_path))["pools"]
    gap, noaddr = p[3], p[4]
    assert gap["liquidity_display"] == db.DASH and "missing" in gap["liquidity_note"]
    assert gap["volume_h24_display"] == db.DASH and "not a number" in gap["volume_h24_note"]
    assert gap["age_note"] == "pool_created_at is after the snapshot time" and gap["age_display"] == db.DASH
    assert noaddr["address"] is None and noaddr["solscan_url"] is None
    assert noaddr["liquidity_display"] == "$1,000.00" and p[1]["status"] == "Snapshot only"


@pytest.mark.parametrize("value,shown", [
    (None, "—"), (Decimal("-1"), "—"), (Decimal("0"), "$0"),
    (Decimal("0.004"), "<$0.01"), (Decimal("0.01"), "$0.01"), (Decimal("0.42"), "$0.42"),
    (Decimal("0.995"), "$1.00"), (Decimal("999.994"), "$999.99"), (Decimal("999.995"), "$1,000.00"),
    (Decimal("1000"), "$1,000"), (Decimal("12345.5"), "$12,346"),
    (Decimal("999999.4"), "$999,999"), (Decimal("999999.5"), "$1.00M"), (Decimal("999994999"), "$999.99M"), (Decimal("999999999"), "$1.00B"), (Decimal("1000000"), "$1.00M"),
    (Decimal("2471711.2255"), "$2.47M"), (Decimal("1500000000"), "$1.50B"),
])
def test_fmt_usd_edges(value, shown):
    assert db.fmt_usd(value) == shown


@pytest.mark.parametrize("secs,shown", [
    (None, "—"), (-5, "—"), (0, "0s"), (59, "59s"), (60, "1m"), (3599, "59m"),
    (3600, "1h 0m"), (4500, "1h 15m"), (86399, "23h 59m"), (86400, "1d 0h"), (190800, "2d 5h"),
])
def test_fmt_age_edges(secs, shown):
    assert db.fmt_age(secs) == shown


@pytest.mark.parametrize("page", [1, 2])
def test_hash_mismatch_is_refused(tmp_path, page):
    raw = make_raw(tmp_path)
    # pick the page by its envelope, never by directory order
    f = next(j.with_suffix(".raw") for j in sorted(raw.rglob("*.json"))
             if json.loads(j.read_text())["params"]["page"] == page)
    old = f.read_bytes()
    tampered = old.replace(b"SOL", b"SOX", 1)
    assert tampered != old, "the tamper must change the bytes"
    f.write_bytes(tampered)
    with pytest.raises(db.BoardError) as e:
        db.build_board(raw)
    assert e.value.code == 3
    assert f"page {page}" in str(e.value)


def test_empty_store_and_gapped_pages_are_refused(tmp_path):
    (tmp_path / "x").mkdir()
    with pytest.raises(db.BoardError) as e:
        db.build_board(tmp_path / "x")
    assert e.value.code == 2
    raw = make_raw(tmp_path / "y", pages=(PAGE1, PAGE2))
    for f in raw.rglob("*"):
        if f.is_file() and '"page":1' in (f.read_text() if f.suffix == ".json" else ""):
            f.unlink()
            f.with_suffix(".raw").unlink()
    with pytest.raises(db.BoardError):
        db.build_board(raw)


def test_wrong_shape_is_loud(tmp_path):
    raw = make_raw(tmp_path, pages=(b'{"oops":[]}',))
    with pytest.raises(db.BoardError) as e:
        db.build_board(raw)
    assert e.value.code == 4


def test_limit_caps_at_forty_and_output_has_no_key(tmp_path):
    many = json.dumps({"data": [json.loads(PAGE1)["data"][0]] * 30}).encode()
    raw = make_raw(tmp_path, pages=(many, many))
    board = db.build_board(raw, limit=40)
    assert board["pool_count"] == 40 and board["pools"][-1]["rank"] == 40
    assert "SYNTHETIC-KEY" not in json.dumps(board)


def test_main_writes_file_atomically(tmp_path):
    raw = make_raw(tmp_path)
    out = tmp_path / "site" / "data" / "board.json"
    assert db.main(["--raw", str(raw), "--out", str(out)]) == 0
    assert json.loads(out.read_text())["pool_count"] == 5 and not out.with_suffix(".tmp").exists()


def test_dex_display_name_comes_from_included_and_falls_back_to_the_id(tmp_path):
    page = json.dumps({"data": json.loads(PAGE1)["data"][:2],
                       "included": [{"id": "synth_dex", "type": "dex", "attributes": {"name": "Synth DEX"}}]}).encode()
    p = db.build_board(make_raw(tmp_path, pages=(page,)))["pools"]
    assert p[0]["dex"] == "Synth DEX" and p[0]["dex_id"] == "synth_dex"
    p2 = db.build_board(make_raw(tmp_path / "b", pages=(PAGE1,)))["pools"]
    assert p2[0]["dex"] == "synth_dex"   # no "included": the id is shown, nothing invented


def _status(age_s, liq):
    snap = datetime(2026, 12, 3, 12, 0, 0, tzinfo=timezone.utc)
    created = (snap - timedelta(seconds=age_s)).strftime("%Y-%m-%dT%H:%M:%SZ") if age_s is not None else None
    item = {"attributes": {"name": "X / SOL", "address": "A" * 40, "pool_created_at": created,
                           "reserve_in_usd": liq, "volume_usd": {"h24": "1"}}}
    p = db.derive_pool(item, 1, snap)
    return p["status"], p["status_reason"]


def test_not_in_study_boundaries():
    assert _status(48 * 3600, "10") == ("Snapshot only", None)                      # exactly 48 h is allowed
    assert _status(48 * 3600 + 1, "10") == ("Not in study", "more than 48 hours old at the snapshot")
    assert _status(60, "0")[0] == "Not in study" and "0" in _status(60, "0")[1]
    assert _status(60, None)[0] == "Not in study"
    assert _status(60, "0.01") == ("Snapshot only", None)
    assert _status(None, "10") == ("Snapshot only", None)                           # unreadable age is not judged


def test_status_counts_in_board(tmp_path):
    b = db.build_board(make_raw(tmp_path))
    assert b["status_counts"] == {"Snapshot only": 3, "Not in study": 2}  # ZERO (2d12h) and GAP (liquidity missing)
    assert [p["status"] for p in b["pools"]] == ["Snapshot only", "Snapshot only", "Not in study", "Not in study", "Snapshot only"]


def test_negative_values_keep_the_exact_string_and_get_a_note():
    snap = datetime(2026, 12, 3, 12, 0, 0, tzinfo=timezone.utc)
    item = {"attributes": {"name": "N / SOL", "address": "B" * 40, "pool_created_at": "2026-12-03T11:00:00Z",
                           "reserve_in_usd": "-5", "volume_usd": {"h24": "-1.5"}}}
    p = db.derive_pool(item, 1, snap)
    assert p["liquidity_usd"] == "-5" and p["liquidity_display"] == db.DASH and p["liquidity_note"] == "negative value in the API response"
    assert p["volume_h24_usd"] == "-1.5" and p["volume_h24_note"] == "negative value in the API response"
    assert p["status"] == "Not in study"


def test_non_finite_values_are_rejected_not_formatted():
    for bad in ("NaN", "Infinity", "-Infinity"):
        v, why = db._dec(bad)
        assert v is None and why == "not a finite number in the API response"


@pytest.mark.parametrize("mint", [
    "So11111111111111111111111111111111111111112",     # wrapped SOL
    "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",    # USDC
    "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn",    # JitoSOL (Sanctum LST)
])
def test_major_base_tokens_from_config_are_excluded(mint):
    snap = datetime(2026, 12, 3, 12, 0, 0, tzinfo=timezone.utc)
    item = {
        "attributes": {
            "name": "MAJOR / USDC",
            "address": "C" * 40,
            "pool_created_at": "2026-12-03T11:30:00Z",
            "reserve_in_usd": "50000",
            "volume_usd": {"h24": "120000"},
        },
        "relationships": {
            "base_token": {"data": {"id": f"solana_{mint}", "type": "token"}},
        },
    }
    p = db.derive_pool(item, 1, snap)
    assert p["status"] == "Not in study"
    assert "major pair" in p["status_reason"]


def test_non_major_base_token_and_bonding_curve_rules():
    snap = datetime(2026, 12, 3, 12, 0, 0, tzinfo=timezone.utc)
    base_item = {
        "attributes": {
            "name": "SYNTHNEW / SOL",
            "address": "D" * 40,
            "pool_created_at": "2026-12-03T11:30:00Z",
            "reserve_in_usd": "50000",
            "volume_usd": {"h24": "120000"},
        },
        "relationships": {
            "base_token": {"data": {"id": "solana_NonMajorSynthMint0000000000000000000001", "type": "token"}},
            "quote_token": {"data": {"id": "solana_So11111111111111111111111111111111111111112", "type": "token"}},
        },
    }
    ok_pool = db.derive_pool(base_item, 1, snap)
    assert ok_pool["status"] == "Snapshot only"

    bc_item = json.loads(json.dumps(base_item))
    bc_item["attributes"]["launchpad_details"] = {"graduated": False}
    bc_pool = db.derive_pool(bc_item, 1, snap)
    assert bc_pool["status"] == "Not in study"
    assert "bonding-curve" in bc_pool["status_reason"]


def test_missing_major_token_list_is_refused(tmp_path):
    with pytest.raises(db.BoardError, match="major"):
        db.load_major_mints(tmp_path / "absent.json")


@pytest.mark.parametrize("details,status", [
    ({"completed": False}, "Not in study"),
    ({"graduation_percentage": 80.1}, "Not in study"),
    ({"completed": True}, "Snapshot only"),
])
def test_only_non_graduated_launchpad_pools_are_excluded(details, status):
    item = {"id": "solana_P", "attributes": {
        "address": "P", "name": "A / SOL", "reserve_in_usd": "100",
        "pool_created_at": "2026-12-07T00:00:00Z", "launchpad_details": details}}
    pool = db.derive_pool(item, 1, datetime(2026, 12, 7, 1, tzinfo=timezone.utc))
    assert pool["status"] == status
