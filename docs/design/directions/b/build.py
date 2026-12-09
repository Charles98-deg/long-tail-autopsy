#!/usr/bin/env python3
"""Build the three static preview pages for direction B "Night desk".

Reads board.json + status.json from the scratchpad copy of the public derived
data, inlines tokens-b.css, renders everything server-side with html.escape.
Output pages make no network requests and contain no JavaScript.
"""
import json
import math
from datetime import datetime, timezone, timedelta
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent
TOKENS = (HERE.parent / "tokens-b.css").read_text()
DATA = Path("/tmp/claude-1000/s/790105337964/scratchpad")
BOARD = json.loads((DATA / "board.json").read_text())
STATUS = json.loads((DATA / "status.json").read_text())[0]

NOW = datetime(2026, 12, 9, 10, 52, tzinfo=timezone.utc)  # capture time, given
CHECKS = [("1h", 1), ("6h", 6), ("24h", 24), ("48h", 48), ("72h", 72)]
CHECK_NAMES = {"entry": "entry", "1h": "1 hour", "6h": "6 hours", "24h": "24 hours", "48h": "48 hours", "72h": "72 hours"}
SEAL_BOARD = "Overall result sealed until 15 Dec 2026, 01:15 UTC"
SEAL_POOL = "No verdict on a single pool"
QUESTION = ("After a Solana pool enters CoinGecko's trending list, does it lose most of its "
            "liquidity within 72 hours more often than a similar pool that never trended?")


# ---------- data helpers ----------
def states(r):
    """[(key, state)] for entry + five checks; entry is always read."""
    return [("entry", "read")] + [(k, r[f"chk_{k}_state"]) for k, _ in CHECKS]


def kind(state):
    if state == "read":
        return "read"
    if state.startswith("missed"):
        return "missed"
    return "due"  # "not yet due"


def n_read(r):
    return sum(1 for _, s in states(r) if kind(s) == "read")


def open_cases():
    return sum(1 for r in BOARD if any(r[f"chk_{k}_state"] == "not yet due" for k, _ in CHECKS))


def minutes_to_next_slot():
    last = datetime.fromisoformat(STATUS["last_run_at"])
    base = last.replace(minute=0, second=0, microsecond=0)
    slot = base
    while slot <= last:
        slot += timedelta(minutes=15)
    return math.ceil((slot - NOW).total_seconds() / 60), slot


def usd(x, cents=False):
    return f"${x:,.2f}" if cents else f"${x:,.0f}"


def lookalikes(n):
    return f"{n} lookalike" + ("" if n == 1 else "s")


def case_no(idx):
    return len(BOARD) - idx  # board.json is newest first; newest = No. 15


def fmt_t(dt):
    return dt.strftime("%-d %b %Y, %H:%M UTC")


N_OPEN = open_cases()
N_MIN, NEXT_SLOT = minutes_to_next_slot()
STATUS_TEXT = f"LIVE · {N_OPEN} cases open · next check in {N_MIN} min"


# ---------- svg dots ----------
def dot_svg(k, size=16, stroke=1.75):
    """Shape per state: filled / hollow / crossed. Colour is only reinforcement."""
    c = size / 2
    r = c - stroke
    base = f'<svg class="dot dot-{k}" width="{size}" height="{size}" viewBox="0 0 {size} {size}" aria-hidden="true" focusable="false">'
    if k == "read":
        return base + f'<circle cx="{c}" cy="{c}" r="{r + 0.5}" fill="var(--ink)" stroke="var(--ink)" stroke-width="{stroke}"/></svg>'
    if k == "missed":
        d = r * 0.62
        return (base + f'<circle cx="{c}" cy="{c}" r="{r}" fill="none" stroke="var(--ink)" stroke-width="{stroke}"/>'
                f'<path d="M{c - d} {c - d} L{c + d} {c + d} M{c + d} {c - d} L{c - d} {c + d}" stroke="var(--ink)" stroke-width="{stroke}" stroke-linecap="square"/></svg>')
    return base + f'<circle cx="{c}" cy="{c}" r="{r}" fill="none" stroke="var(--muted)" stroke-width="{stroke}"/></svg>'


def dots_html(r):
    parts = []
    labels = []
    for key, st in states(r):
        k = kind(st)
        parts.append(dot_svg(k))
        labels.append(f"{CHECK_NAMES[key]} {st if k != 'missed' else 'missed'}")
    aria = "Check-ins: " + ", ".join(labels)
    return f'<span class="dots" role="img" aria-label="{escape(aria)}">{"".join(parts)}</span>'


# ---------- shared css ----------
BASE_CSS = """
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--texture),var(--bg);color:var(--ink);font-family:var(--font-body);font-size:var(--t-14);line-height:var(--lh);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
a{color:var(--accent)}
a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.wrap{max-width:560px;margin:0 auto;padding:0 var(--s-16)}
.eyebrow{font-size:var(--t-12);letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:0}
h1{font-family:var(--font-head);font-size:var(--t-24);line-height:1.15;margin:var(--s-4) 0 var(--s-8);letter-spacing:-.01em;font-weight:700}
.q{margin:0;font-size:var(--t-14);color:var(--ink)}
.seal{display:inline-block;margin:0;padding:var(--s-8) var(--s-12);border:1.5px solid var(--red-pencil);border-radius:var(--radius);color:var(--red-pencil);font-size:var(--t-14);font-weight:700;letter-spacing:.02em;line-height:1.3;transform:rotate(-1.2deg);transform-origin:left center}
.live{margin:0;font-size:var(--t-14);font-weight:700;color:var(--ink)}
.nw{white-space:nowrap}
.live .mark{font-size:18px;line-height:1;color:var(--accent);animation:breathe 2.4s ease-in-out infinite}
.live .word{color:var(--accent);letter-spacing:.06em}
@keyframes breathe{0%,100%{opacity:1}50%{opacity:.55}}
@media (prefers-reduced-motion:reduce){.live .mark{animation:none}}
.dots{display:inline-flex;gap:var(--s-8);align-items:center;vertical-align:middle}
.dot{display:block;flex:none}
.foot{margin-top:var(--s-32);border-top:1px solid var(--rule);padding:var(--s-16) 0 var(--s-24);color:var(--muted);font-size:var(--t-12)}
.foot a{display:inline-flex;align-items:center;min-height:var(--tap);color:var(--ink);font-size:var(--t-14);font-weight:700;text-decoration:underline;text-underline-offset:3px}
.foot p{margin:0 0 var(--s-4)}
"""


def page(title, body, css, desc):
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)}</title>
<meta name="description" content="{escape(desc)}">
<style>
{TOKENS}
{BASE_CSS}
{css}
</style>
</head>
<body>
{body}
</body>
</html>
"""


# ---------- 1) board ----------
BOARD_CSS = """
.head{padding:var(--s-16) 0 var(--s-12)}
.statusbar{margin:var(--s-12) 0 0;padding:var(--s-8) 0;border-top:1px solid var(--rule);border-bottom:1px solid var(--rule)}
.legend{list-style:none;margin:var(--s-8) 0 var(--s-4);padding:0;display:flex;flex-wrap:wrap;gap:var(--s-4) var(--s-16);font-size:var(--t-12);color:var(--muted)}
.legend li{display:inline-flex;align-items:center;gap:var(--s-8)}
.legend-note{margin:0 0 var(--s-8);font-size:var(--t-12);color:var(--muted)}
.cases{list-style:none;margin:0;padding:0;display:grid;gap:var(--s-8)}
.case{display:block;min-height:var(--tap);padding:var(--s-8) var(--s-12) var(--s-12) var(--s-16);background:var(--surface);border:1px solid var(--rule);border-left:3px solid var(--muted);border-radius:var(--radius);color:var(--ink);text-decoration:none;transition:border-color var(--motion-ms) var(--motion-ease),background var(--motion-ms) var(--motion-ease)}
.case:hover{border-left-color:var(--accent);background:#1B212A}
.case:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.c-top{display:flex;justify-content:space-between;align-items:baseline;gap:var(--s-8);font-size:var(--t-12);color:var(--muted);letter-spacing:.06em;text-transform:uppercase}
.c-name{display:flex;justify-content:space-between;align-items:baseline;gap:var(--s-8);margin:var(--s-4) 0 var(--s-4);font-size:var(--t-16);font-weight:700;line-height:1.25}
.c-name .go{color:var(--accent);font-weight:400;flex:none}
.c-meta{margin:0;color:var(--ink);font-size:var(--t-14)}
.c-meta .k{color:var(--muted)}
.c-sub{margin:0;color:var(--muted);font-size:var(--t-14)}
.c-dots{display:flex;align-items:center;gap:var(--s-12);margin-top:var(--s-4)}
.c-sum{font-size:var(--t-12);color:var(--muted)}
.sealwrap{margin:var(--s-12) 0 0;padding:0 var(--s-4)}
"""


def board_row(idx, r):
    nread = n_read(r)
    name = escape(r["pool_name"])
    href = f"preview-pool.html#{escape(r['pool_address'])}"
    return f"""<li><a class="case" href="{href}">
<div class="c-top"><span>No. {case_no(idx)}</span><span>{escape(r['dex_id'])}</span></div>
<div class="c-name"><span>{name}</span><span class="go" aria-hidden="true">&rsaquo;</span></div>
<p class="c-meta"><span class="k">rank</span> {r['rank_at_entry']} <span class="k">&middot; entry</span> {usd(r['l0_usd'])}</p>
<p class="c-sub">{escape(r['group_label'])} &middot; {lookalikes(r['control_count'])}</p>
<div class="c-dots">{dots_html(r)}<span class="c-sum">{nread} of 6 read</span></div>
</a></li>"""


def build_board():
    rows = "\n".join(board_row(i, r) for i, r in enumerate(BOARD))
    legend = f"""<ul class="legend" aria-label="Legend">
<li>{dot_svg('read', 14)}read</li>
<li>{dot_svg('due', 14)}not yet due</li>
<li>{dot_svg('missed', 14)}missed</li>
</ul>
<p class="legend-note">Dots: entry, 1h, 6h, 24h, 48h, 72h.</p>"""
    body = f"""<main class="wrap">
<header class="head">
<p class="eyebrow">Case file &middot; Solana &middot; pre-registered</p>
<h1>Trending Autopsy</h1>
<p class="q">{escape(QUESTION)}</p>
<p class="sealwrap"><span class="seal">{escape(SEAL_BOARD)}</span></p>
<div class="statusbar"><p class="live"><span class="nw"><span class="mark" aria-hidden="true">\u25cf</span> <span class="word">LIVE</span> &middot; {N_OPEN} cases open &middot;</span> <span class="nw">next check in {N_MIN} min</span></p></div>
</header>
<section aria-labelledby="cases-h">
<h2 id="cases-h" class="eyebrow">The board &middot; newest entry first</h2>
{legend}
<ol class="cases">
{rows}
</ol>
</section>
<footer class="foot">
<p>Readings are dollar liquidity as captured. No outcome is shown before scoring.</p>
<p>Collector last ran {fmt_t(datetime.fromisoformat(STATUS['last_run_at']))}. Page captured {fmt_t(NOW)}.</p>
<a href="https://www.coingecko.com" rel="noopener">Powered by CoinGecko</a>
</footer>
</main>"""
    return page("Trending Autopsy: the board", body, BOARD_CSS,
                "A pre-registered study of Solana pools that enter CoinGecko's trending list.")


# ---------- 2) pool ----------
POOL_CSS = """
.back{display:inline-flex;align-items:center;min-height:var(--tap);margin-top:var(--s-8);color:var(--accent);font-size:var(--t-14);text-decoration:underline;text-underline-offset:3px}
.phead{padding:var(--s-8) 0 var(--s-16)}
.phead h1{margin:var(--s-4) 0 var(--s-16);font-size:var(--t-24)}
.rec{margin:var(--s-24) 0 0;padding:0;background:var(--surface);border:1px solid var(--rule);border-radius:var(--radius)}
.rec div{display:grid;grid-template-columns:9.25rem 1fr;gap:var(--s-8);padding:var(--s-12) var(--s-16);border-top:1px solid var(--rule)}
.rec div:first-child{border-top:0}
.rec dt{color:var(--muted);font-size:var(--t-12);letter-spacing:.06em;text-transform:uppercase;padding-top:2px}
.rec dd{margin:0;font-size:var(--t-14)}
.rec dd small{display:block;color:var(--muted);font-size:var(--t-12);margin-top:2px}
h2{font-size:var(--t-12);letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:var(--s-32) 0 var(--s-8);font-weight:400}
.chk{width:100%;border-collapse:collapse;background:var(--surface);border:1px solid var(--rule);border-radius:var(--radius)}
.chk th,.chk td{text-align:left;padding:var(--s-12);border-top:1px solid var(--rule);vertical-align:top;font-weight:400}
.chk thead th{border-top:0;color:var(--muted);font-size:var(--t-12);letter-spacing:.06em;text-transform:uppercase}
.chk tbody th{font-weight:700;white-space:nowrap}
.chk .st{display:flex;align-items:center;gap:var(--s-8)}
.chk .val{text-align:right;white-space:nowrap}
.chk .ph{color:var(--muted)}
.chk .due{display:block;color:var(--muted);font-size:var(--t-12)}
.gt{display:flex;align-items:center;justify-content:space-between;gap:var(--s-12);min-height:var(--tap);margin-top:var(--s-8);padding:var(--s-12) var(--s-16);border:1px solid var(--accent);border-radius:var(--radius);color:var(--accent);font-size:var(--t-14);font-weight:700;text-decoration:none}
.gt:hover{background:#1B212A}
.addr{margin:var(--s-8) 0 0;color:var(--muted);font-size:var(--t-12)}
.sealwrap{margin:0}
"""


def pick_pool():
    cands = [(i, r) for i, r in enumerate(BOARD) if r["group_label"] == "Main group" and r["control_count"] == 3]
    best = max(n_read(r) for _, r in cands)
    return next((i, r) for i, r in cands if n_read(r) == best)  # first in board order on a tie


def build_pool():
    idx, r = pick_pool()
    t0 = datetime.fromisoformat(r["t0"])
    rows = []
    for key, st in states(r):
        k = kind(st)
        if key == "entry":
            val, extra = usd(r["l0_usd"], True), ""
        else:
            hours = dict(CHECKS)[key]
            if k == "read":
                val, extra = usd(r[f"chk_{key}_l_usd"], True), ""
            else:
                val = '<span class="ph">not yet due</span>'
                extra = f'<span class="due">due {escape(fmt_t(t0 + timedelta(hours=hours)))}</span>' if k == "due" else ""
        word = {"read": "read", "due": "not yet due", "missed": "missed (request failed)"}[k]
        rows.append(f'<tr><th scope="row">{escape(key)}</th><td><span class="st">{dot_svg(k)}<span>{word}</span></span>{extra}</td><td class="val">{val}</td></tr>')
    pa = escape(r["pool_address"])
    body = f"""<main class="wrap" id="{pa}">
<a class="back" href="preview-board.html">&lsaquo; Back to the board</a>
<header class="phead">
<p class="eyebrow">Case No. {case_no(idx)} &middot; {escape(r['dex_id'])}</p>
<h1>{escape(r['pool_name'])}</h1>
<p class="seal">{escape(SEAL_POOL)}</p>
</header>
<dl class="rec">
<div><dt>Entered</dt><dd>{escape(fmt_t(t0))}</dd></div>
<div><dt>Rank at entry</dt><dd>{r['rank_at_entry']}</dd></div>
<div><dt>Entry liquidity</dt><dd>{usd(r['l0_usd'], True)}</dd></div>
<div><dt>Group</dt><dd>{escape(r['group_label'])}</dd></div>
<div><dt>Lookalikes</dt><dd>{lookalikes(r['control_count'])}<small>Their names are published after 15 Dec.</small></dd></div>
</dl>
<h2 id="chk-h">Check-ins</h2>
<table class="chk" aria-labelledby="chk-h">
<thead><tr><th scope="col">Check</th><th scope="col">State</th><th scope="col" class="val">Liquidity</th></tr></thead>
<tbody>
{chr(10).join(rows)}
</tbody>
</table>
<h2>Source</h2>
<a class="gt" href="https://www.geckoterminal.com/solana/pools/{pa}" rel="noopener"><span>Open this pool on GeckoTerminal</span><span aria-hidden="true">&nearr;</span></a>
<p class="addr">Pool address: {pa}</p>
<footer class="foot">
<p>Readings are dollar liquidity as captured. A single pool says nothing on its own.</p>
<a href="https://www.coingecko.com" rel="noopener">Powered by CoinGecko</a>
</footer>
</main>"""
    return page(f"Case No. {case_no(idx)}: {r['pool_name']}", body, POOL_CSS,
                "One case in the Trending Autopsy study."), r


# ---------- 3) og ----------
OG_CSS = """
html,body{width:1200px;height:630px;margin:0;overflow:hidden}
body{position:relative;background:var(--texture),var(--bg);font-size:20px}
.frame{position:absolute;inset:28px;border:1px solid var(--rule);border-radius:var(--radius)}
.tab{position:absolute;top:0;left:64px;transform:translateY(-50%);background:var(--bg);padding:0 14px;font-size:18px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.in{position:absolute;inset:0;padding:66px 84px 0}
.t{margin:0;font-family:var(--font-head);font-size:84px;line-height:1;letter-spacing:-.02em;font-weight:700}
.q{margin:20px 0 0;max-width:1040px;font-size:28px;line-height:1.3;color:var(--ink)}
.seal{display:inline-block;margin:28px 0 0;padding:10px 20px;border:2px solid var(--red-pencil);border-radius:var(--radius);color:var(--red-pencil);font-size:24px;font-weight:700;letter-spacing:.02em;transform:rotate(-1.2deg);transform-origin:left center}
.live{margin:26px 0 0;font-size:26px;font-weight:700}
.live .a{color:var(--accent)}
.motif{position:absolute;left:84px;bottom:64px}
.motif .row{display:flex;align-items:center;gap:0}
.motif .link{width:46px;height:2px;background:var(--rule);flex:none;margin:0 -2px}
.motif .cap{margin:14px 0 0;font-size:18px;color:var(--muted);letter-spacing:.02em}
.pw{position:absolute;right:84px;bottom:64px;font-size:18px;font-weight:700;color:var(--ink);text-decoration:underline;text-underline-offset:4px}
"""


def build_og():
    big = []
    for i in range(6):
        big.append(dot_svg("read" if i == 0 else "due", 44, 3))
        if i < 5:
            big.append('<span class="link"></span>')
    body = f"""<div class="frame"><span class="tab">Case file &middot; Solana &middot; pre-registered</span></div>
<div class="in">
<h1 class="t">Trending Autopsy</h1>
<p class="q">{escape(QUESTION)}</p>
<p class="seal">{escape(SEAL_BOARD)}</p>
<p class="live"><span class="a"><span aria-hidden="true">\u25cf</span> LIVE</span> \u00b7 {N_OPEN} cases open \u00b7 next check in {N_MIN} min</p>
</div>
<div class="motif" aria-hidden="true"><div class="row">{''.join(big)}</div><p class="cap">entry, 1h, 6h, 24h, 48h, 72h</p></div>
<div class="pw">Powered by CoinGecko</div>"""
    return page("Trending Autopsy (link preview)", body, OG_CSS, "Link preview image.")


if __name__ == "__main__":
    (HERE / "preview-board.html").write_text(build_board())
    pool_html, pr = build_pool()
    (HERE / "preview-pool.html").write_text(pool_html)
    (HERE / "preview-og.html").write_text(build_og())
    print("open:", N_OPEN, "next in", N_MIN, "min (slot", NEXT_SLOT.isoformat() + ")")
    print("pool:", pr["pool_name"], "case", case_no(pick_pool()[0]), "read", n_read(pr))
