"""Schema contract for pool payloads.

Required fields come from the Coingecko docs example response for
trending_pools / new_pools / pools-addresses (an ETH example). A real Solana
response has NOT been seen yet: first live call must be diffed against this
contract (see PLAN: 'RAW FIRST'). Any missing required field raises, so a
silent API change cannot corrupt the dataset.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any


class SchemaError(ValueError):
    pass


@dataclass(frozen=True)
class PoolRow:
    pool_id: str
    address: str
    name: str
    pool_created_at: str
    reserve_in_usd: float
    volume_h1_usd: float
    volume_h24_usd: float
    tx_h1: int
    base_token_id: str
    quote_token_id: str
    dex_id: str
    is_bonding_curve: bool


def _need(d: dict, path: str) -> Any:
    cur: Any = d
    for part in path.split("."):
        if not isinstance(cur, dict) or part not in cur or cur[part] is None:
            raise SchemaError(f"missing required field: {path}")
        cur = cur[part]
    return cur


def _num(v: Any, path: str) -> float:
    try:
        x = float(v)
    except (TypeError, ValueError) as e:
        raise SchemaError(f"non-numeric {path}: {v!r}") from e
    if x != x or x in (float("inf"), float("-inf")):
        raise SchemaError(f"non-finite {path}: {v!r}")
    return x


def parse_pool(item: dict) -> PoolRow:
    attrs = _need(item, "attributes")
    if not isinstance(attrs, dict):
        raise SchemaError("attributes is not an object")
    reserve = _num(_need(item, "attributes.reserve_in_usd"), "reserve_in_usd")
    if reserve < 0:
        raise SchemaError("negative reserve_in_usd")
    tx = _need(item, "attributes.transactions.h1")
    return PoolRow(
        pool_id=str(_need(item, "id")),
        address=str(_need(item, "attributes.address")),
        name=str(_need(item, "attributes.name")),
        pool_created_at=str(_need(item, "attributes.pool_created_at")),
        reserve_in_usd=reserve,
        volume_h1_usd=_num(_need(item, "attributes.volume_usd.h1"), "volume_usd.h1"),
        volume_h24_usd=_num(_need(item, "attributes.volume_usd.h24"), "volume_usd.h24"),
        tx_h1=int(_need(tx, "buys")) + int(_need(tx, "sells")),
        base_token_id=str(_need(item, "relationships.base_token.data.id")),
        quote_token_id=str(_need(item, "relationships.quote_token.data.id")),
        dex_id=str(_need(item, "relationships.dex.data.id")),
        # docs: non-graduated launchpad pools carry a launchpad_details object
        is_bonding_curve=bool(attrs.get("launchpad_details")),
    )


def parse_pool_list(body: dict) -> list[PoolRow]:
    data = body.get("data")
    if not isinstance(data, list):
        raise SchemaError("response has no 'data' list")
    return [parse_pool(x) for x in data]
