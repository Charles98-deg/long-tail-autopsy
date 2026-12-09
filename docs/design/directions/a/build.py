#!/usr/bin/env python3
"""Build the three static preview pages for direction A "Manila folder".

Inputs (read only): tokens-a.css, board.json, status.json.
Outputs (written next to this file): preview-board.html, preview-pool.html, preview-og.html.
No network, no JS: all pool text is escaped at build time.
Run:  python3 build.py
"""
import json
from datetime import datetime, timedelta, timezone
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent
TOKENS = (HERE.parent / "tokens-a.css").read_text()
SCRATCH = Path("/tmp/claude-1000/s/790105337964/scratchpad")
BOARD = json.loads((SCRATCH / "board.json").read_text())
STATUS = json.loads((SCRATCH / "status.json").read_text())
if isinstance(STATUS, list):
    STATUS = STATUS[0]

SEAL_BOARD = "Overall result sealed until 15 Dec 2026, 01:15 UTC"
SEAL_POOL = "No verdict on a single pool"
CHECKS = ["1h", "6h", "24h", "48h", "72h"]
LABELS = ["entry"] + CHECKS

# ---- derived facts (all from the data above) ------------------------------
NOW = datetime(2026, 12, 9, 10, 52, tzinfo=timezone.utc)  # capture time given in the brief
last_run = datetime.fromisoformat(STATUS["last_run_at"])
# next :00 :15 :30 :45 slot strictly after the last run
next_slot = last_run.replace(minute=0, second=0, microsecond=0) + timedelta(minutes=(last_run.minute // 15 + 1) * 15)
mins_to_next = max(0, round((next_slot - NOW).total_seconds() / 60))
open_cases = sum(1 for p in BOARD if any(p[f"chk_{c}_state"] == "not yet due" for c in CHECKS))
STATUS_LINE = f"● LIVE · {open_cases} cases open · next check in {mins_to_next} min"
N = len(BOARD)
STATUS_HTML = (f'<span class="mark" aria-hidden="true">\u25CF</span> <span>LIVE \u00B7 {open_cases} cases open '
               f'\u00B7 next check in {mins_to_next} min</span>')


def states(p):
    """Six states: entry is always read."""
    return ["read"] + [
        "read" if p[f"chk_{c}_state"] == "read"
        else "missed" if p[f"chk_{c}_state"].startswith("missed")
        else "not yet due"
        for c in CHECKS
    ]


def case_no(i):  # board.json is newest first: index 0 is the newest case
    return N - i


def usd0(v):
    return "$" + f"{round(v):,}"


def usd2(v):
    return "$" + f"{v:,.2f}"


def lookalikes(n):
    return f"{n} lookalike" + ("" if n == 1 else "s")


def when(iso):
    d = datetime.fromisoformat(iso).astimezone(timezone.utc)
    return f"{d.day} {d.strftime('%b %Y, %H:%M:%S')} UTC"


def dot(state, size=16, idx=0):
    r = size / 2
    c = r
    base = f'<svg class="dot" width="{size}" height="{size}" viewBox="0 0 {size} {size}" aria-hidden="true" focusable="false" style="--i:{idx}">'
    if state == "read":
        return base + f'<circle cx="{c}" cy="{c}" r="{r-1}" fill="var(--ink)"/></svg>'
    if state == "missed":
        k = r * 0.42
        return (base + f'<circle cx="{c}" cy="{c}" r="{r-1.2}" fill="none" stroke="var(--ink)" stroke-width="1.6"/>'
                f'<path d="M{c-k} {c-k}L{c+k} {c+k}M{c+k} {c-k}L{c-k} {c+k}" stroke="var(--ink)" stroke-width="1.6" stroke-linecap="round"/></svg>')
    return base + f'<circle cx="{c}" cy="{c}" r="{r-1.2}" fill="none" stroke="var(--muted)" stroke-width="1.7"/></svg>'


def dots_label(p):
    st = states(p)
    return "Check-ins: " + ", ".join(f"{l} {s}" for l, s in zip(LABELS, st))


BASE_CSS = """
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);background-image:var(--texture);color:var(--ink);
  font-family:var(--font-body);font-size:var(--t-16);line-height:var(--lh);
  font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
a{color:var(--accent)}
a:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.head{font-family:var(--font-head)}
.seal{display:inline-block;color:var(--red-pencil);border:2px solid var(--red-pencil);
  background:var(--surface);padding:6px 12px;font-family:var(--font-head);font-style:italic;
  font-weight:700;font-size:var(--t-14);line-height:1.3;letter-spacing:.01em;
  transform:rotate(-1.2deg);border-radius:var(--radius)}
.live{display:inline-flex;align-items:center;gap:var(--s-8);font-weight:700;font-size:var(--t-14);
  color:var(--ink);background:var(--surface);border:1px solid var(--rule);border-radius:var(--radius);
  padding:var(--s-8) var(--s-12);line-height:1.3}
.live .mark{color:var(--accent)}
.dot{display:block;flex:none;transform-origin:center}
@keyframes fill{from{opacity:0;transform:scale(.55)}to{opacity:1;transform:scale(1)}}
.dot{animation:fill var(--motion-ms) var(--motion-ease) both;animation-delay:calc(var(--i)*40ms)}
@media (prefers-reduced-motion: reduce){.dot{animation:none}}
.attr{font-size:var(--t-14);color:var(--muted)}
.nw{white-space:nowrap}
"""


def page(title, css, body, extra_head=""):
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)}</title>
<style>
{TOKENS}
{BASE_CSS}
{css}
</style>
{extra_head}
</head>
<body>
{body}
</body>
</html>
"""


# ===================== 1) BOARD ============================================
BOARD_CSS = """
.wrap{max-width:480px;margin:0 auto;padding:0 var(--s-12) var(--s-24)}
.strip{display:flex;justify-content:space-between;align-items:flex-end;gap:var(--s-8);padding-top:var(--s-12)}
.tab{background:var(--surface);border:1px solid var(--rule);border-bottom:0;border-radius:6px 6px 0 0;
  padding:6px var(--s-12);font-size:var(--t-12);letter-spacing:.08em;text-transform:uppercase;
  font-weight:700;color:var(--muted);margin-bottom:-1px;position:relative}
.strip .attr{font-size:var(--t-12);padding-bottom:6px}
.sheet{background:var(--surface);border:1px solid var(--rule);border-radius:0 var(--radius) var(--radius) var(--radius);
  padding:var(--s-16) var(--s-16) var(--s-16)}
h1{font-family:var(--font-head);font-size:var(--t-32);line-height:1.1;margin:0 0 var(--s-8);letter-spacing:-.01em}
.q{margin:0 0 var(--s-12);font-size:var(--t-16);line-height:1.4}
.meta{margin:0 calc(-1*var(--s-16))}
.meta .live{display:flex;border-left:0;border-right:0;border-radius:0;padding:10px var(--s-12) 10px var(--s-16);white-space:nowrap;font-weight:600;letter-spacing:-.01em}
.seal-row{margin-top:var(--s-12);padding:2px 0 4px 2px}
.listhead{display:flex;justify-content:space-between;align-items:baseline;margin:var(--s-16) 0 var(--s-4);padding:0 2px}
.listhead h2{font-family:var(--font-head);font-size:var(--t-20);margin:0}
.listhead span{font-size:var(--t-12);color:var(--muted)}
.cols{display:grid;grid-template-columns:repeat(6,38px);padding:var(--s-8) var(--s-12) var(--s-4) 17px;
  font-size:var(--t-12);color:var(--muted);line-height:1.2;margin-top:var(--s-8)}
.cols span{display:block;text-align:left}
.legend{display:flex;flex-wrap:wrap;gap:var(--s-4) var(--s-16);font-size:var(--t-12);color:var(--muted);padding:0 2px var(--s-4)}
.legend span{display:inline-flex;align-items:center;gap:6px}
ol.cases{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:var(--s-8)}
.case{display:block;min-height:var(--tap);background:var(--surface);border:1px solid var(--rule);
  border-left:4px solid var(--ink);border-radius:var(--radius);padding:var(--s-12);color:var(--ink);text-decoration:none}
.case:hover{background:#fff}
.case .top{display:flex;align-items:baseline;gap:var(--s-12)}
.no{flex:none;font-family:var(--font-head);font-weight:700;font-size:var(--t-14);color:var(--ink);
  border:1px solid var(--ink);padding:1px 7px;border-radius:var(--radius);background:var(--bg);white-space:nowrap}
.name{font-family:var(--font-head);font-weight:700;font-size:var(--t-20);line-height:1.2;min-width:0}
.facts{margin:var(--s-8) 0 0;font-size:var(--t-14);line-height:1.4;color:var(--muted)}
.facts b{color:var(--ink);font-weight:600}
.nw{white-space:nowrap}
.checks{display:flex;align-items:center;justify-content:space-between;gap:var(--s-8);margin-top:var(--s-12);min-height:24px}
.dots{display:grid;grid-template-columns:repeat(6,38px);align-items:center}
.sum{font-size:var(--t-12);color:var(--muted);white-space:nowrap}
.foot{margin-top:var(--s-24);padding-top:var(--s-12);border-top:1px solid var(--rule);display:flex;flex-direction:column;gap:var(--s-4)}
.foot .attr{color:var(--ink);font-weight:600}
.foot small{font-size:var(--t-12);color:var(--muted)}
"""


def board_page():
    rows = []
    for i, p in enumerate(BOARD):
        st = states(p)
        nread = sum(1 for s in st if s == "read")
        dots = "".join(dot(s, 16, k) for k, s in enumerate(st))
        rows.append(f"""<li><a class="case" href="preview-pool.html">
  <div class="top"><span class="no">No. {case_no(i)}</span><span class="name">{escape(p['pool_name'])}</span></div>
  <p class="facts"><span class="nw"><b>{escape(p['dex_id'])}</b> &middot; rank {p['rank_at_entry']} at entry</span><br>
  <span class="nw"><b>{usd0(p['l0_usd'])}</b> liquidity at entry</span><br>
  <span class="nw">{escape(p['group_label'])} &middot; {lookalikes(p['control_count'])}</span></p>
  <div class="checks"><div class="dots" role="img" aria-label="{escape(dots_label(p))}">{dots}</div>
  <span class="sum">{nread} of 6 read</span></div>
</a></li>""")
    cols = "".join(f"<span>{l}</span>" for l in LABELS)
    body = f"""<div class="wrap">
<div class="strip"><div class="tab">Case file &middot; Solana</div><div class="attr">Powered by CoinGecko</div></div>
<header class="sheet">
  <h1>Trending Autopsy</h1>
  <p class="q">When a Solana pool enters CoinGecko&rsquo;s top 40 trending list, does its liquidity fall by 80% or more within 72 hours more often than a lookalike pool that never trended?</p>
  <div class="meta"><div class="live" role="status">{STATUS_HTML}</div></div>
  <div class="seal-row"><span class="seal">Overall result sealed until <span class="nw">15 Dec 2026, 01:15 UTC</span></span></div>
</header>
<div class="listhead"><h2>Open cases</h2><span>newest first &middot; updated {last_run.strftime('%H:%M')} UTC</span></div>
<div class="legend" aria-label="Legend"><span>{dot('read',14)} read</span><span>{dot('not yet due',14)} not yet due</span><span>{dot('missed',14)} missed</span></div>
<div class="cols" aria-hidden="true">{cols}</div>
<ol class="cases">
{chr(10).join(rows)}
</ol>
<footer class="foot"><span class="attr">Powered by CoinGecko</span>
<small>Readings are dollars of pool liquidity, shown as recorded. No results are published before 15 Dec 2026.</small></footer>
</div>"""
    return page("Trending Autopsy: Board (preview A)", BOARD_CSS, body)


# ===================== 2) POOL =============================================
def pick_pool():
    cands = [(i, p) for i, p in enumerate(BOARD) if p["group_label"] == "Main group" and p["control_count"] == 3]
    # most checks read; ties go to the newest entry (first in board order)
    best = max(cands, key=lambda ip: (sum(1 for s in states(ip[1]) if s == "read"), -ip[0]))
    return best


POOL_CSS = """
.wrap{max-width:480px;margin:0 auto;padding:0 var(--s-12) var(--s-24)}
.strip{display:flex;padding-top:0}
.tab{background:var(--surface);border:1px solid var(--rule);border-bottom:0;border-radius:6px 6px 0 0;
  padding:6px var(--s-12);font-size:var(--t-12);letter-spacing:.08em;text-transform:uppercase;font-weight:700;color:var(--muted);margin-bottom:-1px;position:relative}
.back{display:inline-flex;align-items:center;min-height:var(--tap);padding:0 var(--s-4);font-size:var(--t-14);color:var(--accent)}
.sheet{background:var(--surface);border:1px solid var(--rule);border-radius:0 var(--radius) var(--radius) var(--radius);padding:var(--s-16)}
.no{display:inline-block;font-family:var(--font-head);font-weight:700;font-size:var(--t-14);border:1px solid var(--ink);
  padding:1px 8px;border-radius:var(--radius);background:var(--bg)}
h1{font-family:var(--font-head);font-size:var(--t-32);line-height:1.1;margin:var(--s-8) 0 var(--s-4);letter-spacing:-.01em}
.sub{margin:0;color:var(--muted);font-size:var(--t-14)}
.seal-row{margin:var(--s-16) 0 var(--s-4);padding:2px 0 4px 2px}
h2{font-family:var(--font-head);font-size:var(--t-20);margin:var(--s-24) 0 var(--s-8);padding-bottom:var(--s-4);border-bottom:1px solid var(--rule)}
dl.facts{margin:0;display:grid;grid-template-columns:auto 1fr;gap:var(--s-8) var(--s-16);font-size:var(--t-14)}
dl.facts dt{color:var(--muted)}
dl.facts dd{margin:0;font-weight:600}
table{width:100%;border-collapse:collapse;font-size:var(--t-14)}
caption{text-align:left;color:var(--muted);font-size:var(--t-12);padding-bottom:var(--s-8)}
th{font-size:var(--t-12);font-weight:600;color:var(--muted);text-align:left;padding:var(--s-8) var(--s-8) var(--s-8) 0;border-bottom:1px solid var(--rule)}
td,tbody th{padding:var(--s-12) var(--s-8) var(--s-12) 0;border-bottom:1px solid rgba(140,132,112,.45);vertical-align:middle}
tbody th{font-size:var(--t-14);font-weight:700;color:var(--ink);font-family:var(--font-head)}
.state{display:inline-flex;align-items:center;gap:var(--s-8)}
.num{text-align:right;white-space:nowrap;font-weight:600}
th.num{text-align:right}
.ph{color:var(--muted);font-weight:400}
.ext{display:flex;align-items:center;justify-content:space-between;gap:var(--s-8);min-height:var(--tap);margin-top:var(--s-16);
  padding:0 var(--s-12);border:1px solid var(--accent);border-radius:var(--radius);font-weight:600;font-size:var(--t-14);text-decoration:none;background:var(--bg)}
.ext:hover{background:#fff}
.addr{margin:var(--s-8) 0 0;font-size:var(--t-12);color:var(--muted)}
.foot{margin-top:var(--s-24);padding-top:var(--s-12);border-top:1px solid var(--rule);display:flex;flex-direction:column;gap:var(--s-4)}
.foot .attr{color:var(--ink);font-weight:600}
.foot small{font-size:var(--t-12);color:var(--muted)}
"""


def pool_page():
    i, p = pick_pool()
    st = states(p)
    nread = sum(1 for s in st if s == "read")
    reads = [p["l0_usd"]] + [p[f"chk_{c}_l_usd"] for c in CHECKS]
    word = {"read": "read", "not yet due": "not yet due", "missed": "missed"}
    trs = []
    for k, (lab, s, v) in enumerate(zip(LABELS, st, reads)):
        if s == "read" and v is not None:
            cell = f"{usd2(v)}"
        elif s == "missed":
            cell = '<span class="ph">missed (request failed)</span>'
        else:
            cell = '<span class="ph">not yet due</span>'
        trs.append(f'<tr><th scope="row">{lab}</th><td><span class="state">{dot(s, 16, k)}{word[s]}</span></td><td class="num">{cell}</td></tr>')
    gt = f"https://www.geckoterminal.com/solana/pools/{escape(p['pool_address'], quote=True)}"
    body = f"""<div class="wrap">
<a class="back" href="preview-board.html">&larr; All cases</a>
<div class="strip"><div class="tab">Case file &middot; Solana</div></div>
<main class="sheet">
  <span class="no">No. {case_no(i)}</span>
  <h1>{escape(p['pool_name'])}</h1>
  <p class="sub">{escape(p['dex_id'])} &middot; rank {p['rank_at_entry']} at entry</p>
  <div class="seal-row"><span class="seal">{escape(SEAL_POOL)}</span></div>

  <h2>Entry</h2>
  <dl class="facts">
    <dt>Entered trending</dt><dd>{when(p['t0'])}</dd>
    <dt>Liquidity at entry</dt><dd>{usd2(p['l0_usd'])}</dd>
    <dt>Group</dt><dd>{escape(p['group_label'])}</dd>
    <dt>Lookalikes</dt><dd>{lookalikes(p['control_count'])}; their names are published after 15 Dec</dd>
  </dl>

  <h2>Check-ins <span class="sum" style="font-family:var(--font-body);font-size:var(--t-12);font-weight:400;color:var(--muted)">&middot; {nread} of 6 read</span></h2>
  <table>
    <caption>Pool liquidity in US dollars at each check-in, as recorded.</caption>
    <thead><tr><th scope="col">Check-in</th><th scope="col">State</th><th scope="col" class="num">Reading</th></tr></thead>
    <tbody>
{chr(10).join(trs)}
    </tbody>
  </table>

  <a class="ext" href="{gt}" rel="noopener noreferrer" target="_blank"><span>View this pool on GeckoTerminal</span><span aria-hidden="true">&#8599;</span></a>
  <p class="addr">Pool address: {escape(p['pool_address'])}</p>
</main>
<footer class="foot"><span class="attr">Powered by CoinGecko</span>
<small>Readings are dollars of pool liquidity, shown as recorded. No results are published before 15 Dec 2026.</small></footer>
</div>"""
    return page(f"Trending Autopsy: {p['pool_name']} (preview A)", POOL_CSS, body)


# ===================== 3) OG ===============================================
OG_CSS = """
html,body{width:1200px;height:630px;margin:0;overflow:hidden}
body{position:relative}
.folder{position:absolute;left:48px;top:64px;right:48px;bottom:48px}
.tab{position:absolute;left:0;top:-34px;height:35px;background:var(--surface);border:2px solid var(--rule);border-bottom:0;
  border-radius:10px 10px 0 0;padding:0 22px;display:flex;align-items:center;font-size:var(--t-14);letter-spacing:.1em;
  text-transform:uppercase;font-weight:700;color:var(--muted)}
.sheet{position:absolute;inset:0;background:var(--surface);border:2px solid var(--rule);border-radius:0 4px 4px 4px;
  padding:36px 52px 28px;display:flex;flex-direction:column;align-items:flex-start}
h1{font-family:var(--font-head);font-size:76px;line-height:1;margin:0 0 14px;letter-spacing:-.02em}
.q{margin:0;font-size:28px;line-height:1.35;max-width:700px}
.live{margin-top:22px;font-size:24px;padding:10px 20px}
.motif{position:absolute;right:56px;top:48px;width:292px;display:flex;flex-direction:column;align-items:center;gap:16px}
.motif .row{display:flex;gap:14px}
.motif .cap{font-size:var(--t-14);color:var(--muted);text-align:center;line-height:1.3}
.seal{margin-top:24px;font-size:26px;padding:10px 20px;border-width:3px}
.bottom{margin-top:auto;width:100%;display:flex;justify-content:space-between;align-items:baseline}
.attr{font-size:20px;font-weight:600;color:var(--ink)}
.tag{font-size:var(--t-14);color:var(--muted)}
"""


def og_page():
    # decoration only: entry is always read, the rest are shown hollow
    dots = "".join(dot("read" if k == 0 else "not yet due", 36, k) for k in range(6))
    body = f"""<div class="folder">
  <div class="tab">Case file &middot; Solana</div>
  <div class="sheet">
    <h1>Trending Autopsy</h1>
    <p class="q">When a Solana pool enters CoinGecko&rsquo;s top 40 trending list, does its liquidity fall by 80% or more within 72 hours more often than a lookalike pool that never trended?</p>
    <div class="live" role="status">{STATUS_HTML}</div>
    <div class="motif" aria-hidden="true"><div class="row">{dots}</div><div class="cap">entry, 1h, 6h, 24h, 48h, 72h</div></div>
    <div class="seal">{escape(SEAL_BOARD)}</div>
    <div class="bottom"><span class="attr">Powered by CoinGecko</span><span class="tag">A pre-registered study</span></div>
  </div>
</div>"""
    return page("Trending Autopsy: link preview (A)", OG_CSS, body)


if __name__ == "__main__":
    (HERE / "preview-board.html").write_text(board_page())
    (HERE / "preview-pool.html").write_text(pool_page())
    (HERE / "preview-og.html").write_text(og_page())
    print("status line:", STATUS_LINE)
    i, p = pick_pool()
    print("pool page:", p["pool_name"], "No.", case_no(i))
