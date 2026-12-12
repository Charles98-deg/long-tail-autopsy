"""Made-up events for the rolling-rules tests. No real data."""
from __future__ import annotations

import random
from datetime import datetime, timedelta, timezone
from decimal import Decimal as D

from analysis.scoring import Check, Event, Pool

HOURS = (1, 6, 24, 48, 72)


def pool(name: str, t0: datetime, path: list[tuple[str, str]] | None = None, pending_from: int | None = None,
         censor_at: datetime | None = None) -> Pool:
    """path: (L, T) per check; None entries mean missed."""
    path = path or [("1000", "1000")] * 5
    checks = {}
    for i, h in enumerate(HOURS):
        due = t0 + timedelta(hours=h)
        if pending_from is not None and i >= pending_from:
            checks[h] = Check(h, "pending", due_at=due)
        elif path[i] is None:
            checks[h] = Check(h, "missed", due_at=due)
        else:
            l, t = path[i]
            checks[h] = Check(h, "read", D(l), D(t), "ok", "ok", due, due + timedelta(minutes=1))
    return Pool(name, D("1000"), D("1000"), checks, censor_at=censor_at)


def event(i: int, t0: datetime, treated: Pool, controls: list[Pool], grp: str = "main", w: str = "0.95") -> Event:
    return Event(f"{i:064x}", treated, 1 + i % 40, "pumpswap", t0.strftime("%Y-%m-%dT%H:%M:%SZ"),
                 t0, D(w), grp, primary=controls)


DOWN = [("1000", "1000"), ("100", "100"), ("100", "100"), ("100", "100"), ("100", "100")]
FLAT = [("1000", "1000")] * 5


def synthetic_events(n: int = 40, p_t: float = 0.5, p_c: float = 0.3, seed: int = 7,
                     start: datetime = datetime(2026, 12, 15, 2, 0, tzinfo=timezone.utc)) -> list[Event]:
    rng = random.Random(seed)
    out = []
    for i in range(n):
        t0 = start + timedelta(minutes=15 * i)
        tr = pool(f"T{i}", t0, DOWN if rng.random() < p_t else FLAT)
        cs = [pool(f"C{i}_{j}", t0, DOWN if rng.random() < p_c else FLAT) for j in range(rng.choice([1, 2, 3]))]
        out.append(event(i, t0, tr, cs))
    return out
