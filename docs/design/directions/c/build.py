#!/usr/bin/env python3
"""Build static previews for direction C "Lab report".
Reads board.json + status.json + tokens-c.css, writes three self-contained HTML files.
No JS, no network. All untrusted text goes through html.escape."""
import json, html, datetime as dt
from pathlib import Path

HERE = Path(__file__).resolve().parent
TOKENS = (HERE.parent / "tokens-c.css").read_text()
SCRATCH = Path("/tmp/claude-1000/s/790105337964/scratchpad")
BOARD = json.loads((SCRATCH / "board.json").read_text())
STATUS = json.loads((SCRATCH / "status.json").read_text())
if isinstance(STATUS, list):
    STATUS = STATUS[0]

E = lambda s: html.escape(str(s), quote=True)
KEYS = ["1h", "6h", "24h", "48h", "72h"]
LABELS = ["entry"] + KEYS

# ---- derived numbers (no invention) ----
N_OPEN = sum(1 for r in BOARD if any(r[f"chk_{k}_state"] == "not yet due" for k in KEYS))
NOW = dt.datetime(2026, 12, 9, 10, 52, tzinfo=dt.timezone.utc)  # capture time given by brief
last = dt.datetime.fromisoformat(STATUS["last_run_at"])
slot_min = (last.minute // 15 + 1) * 15
nxt = last.replace(minute=0, second=0, microsecond=0) + dt.timedelta(minutes=slot_min)
NEXT_MIN = max(0, int((nxt - NOW).total_seconds() // 60))
STATUS_TEXT = f"LIVE · {N_OPEN} cases open · next check in {NEXT_MIN} min"

def usd(x):
    return "${:,.0f}".format(x)

def when(iso):
    d = dt.datetime.fromisoformat(iso).astimezone(dt.timezone.utc)
    return d.strftime("%-d %b %Y, %H:%M UTC")

def states(r):
    out = ["read"]
    for k in KEYS:
        s = r[f"chk_{k}_state"]
        out.append("read" if s == "read" else "missed" if s.startswith("missed") else "due")
    return out

WORD = {"read": "read", "due": "not yet due", "missed": "missed"}

def dot(state, size=16):
    r = size / 2 - 1.5
    c = size / 2
    if state == "read":
        body = f'<circle cx="{c}" cy="{c}" r="{r}" fill="var(--ink)" stroke="var(--ink)" stroke-width="2"/>'
    elif state == "due":
        body = f'<circle cx="{c}" cy="{c}" r="{r}" fill="var(--surface)" stroke="var(--rule)" stroke-width="2"/>'
    else:
        d = r * 0.55
        body = (f'<circle cx="{c}" cy="{c}" r="{r}" fill="var(--surface)" stroke="var(--muted)" stroke-width="2"/>'
                f'<path d="M{c-d} {c-d}L{c+d} {c+d}M{c+d} {c-d}L{c-d} {c+d}" stroke="var(--muted)" stroke-width="2" stroke-linecap="round"/>')
    return f'<svg class="dot" width="{size}" height="{size}" viewBox="0 0 {size} {size}" aria-hidden="true" focusable="false">{body}</svg>'

def lookalikes(n):
    return f"{n} lookalike" + ("" if n == 1 else "s")

COMMON_CSS = TOKENS + """
:root { --font-num: var(--font-body); } /* max two families: serif + sans only */
*, *::before, *::after { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--texture), var(--bg); background-color: var(--bg); color: var(--ink);
  font-family: var(--font-body); font-size: var(--t-14); line-height: var(--lh); font-variant-numeric: tabular-nums; }
h1, h2, h3 { font-family: var(--font-head); color: var(--accent); font-weight: 700; margin: 0; letter-spacing: -.005em; }
a { color: var(--accent); }
a:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.wrap { max-width: 480px; margin: 0 auto; padding: 0 var(--s-16); }
.tab { font-size: var(--t-12); letter-spacing: .08em; text-transform: uppercase; color: var(--muted); font-weight: 600; }
.status { display: flex; align-items: center; gap: var(--s-8); font-size: var(--t-14); font-weight: 600; color: var(--ink); }
.status .live { color: var(--accent); font-size: 22px; line-height: 1; }
.seal { display: inline-block; border: 2px solid var(--red-pencil); color: var(--red-pencil); background: var(--surface);
  padding: var(--s-8) var(--s-12); font-family: var(--font-head); font-style: italic; font-weight: 700; font-size: var(--t-14);
  line-height: 1.3; border-radius: var(--radius); transform: rotate(-1.2deg); margin: 0; }
.dot { flex: none; display: block; }
.powered { font-size: var(--t-14); color: var(--muted); }
.powered strong { color: var(--ink); font-weight: 600; }
"""

def page(title, body_css, body):
    return f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(title)}</title>
<style>
{COMMON_CSS}
{body_css}
</style></head>
<body>
{body}
</body></html>
"""

QUESTION = ("After a Solana pool enters CoinGecko’s trending top 40, does it lose 80% or more of its "
            "liquidity within 72 hours more often than a matched pool that never trended?")

# ================= BOARD =================
board_css = """
header.top { padding: var(--s-24) 0 var(--s-16); border-bottom: 1px solid var(--rule); background: rgba(245,247,250,.92); }
header.top h1 { font-size: var(--t-32); line-height: 1.1; margin: var(--s-8) 0 var(--s-12); }
header.top p.q { margin: 0 0 var(--s-16); font-size: var(--t-16); line-height: 1.4; max-width: 34ch; }
.statusbar { background: var(--surface); border: 1px solid var(--rule); border-left: 3px solid var(--accent); border-radius: var(--radius);
  padding: var(--s-8) var(--s-12); min-height: var(--tap); display: flex; align-items: center; margin-bottom: var(--s-16); }
.statusbar .status { font-size: 13px; gap: 6px; white-space: nowrap; }
.sealrow { padding: var(--s-4) var(--s-4) 0; }
.keyrow { display: grid; grid-template-columns: 1fr; gap: var(--s-8); padding: var(--s-16) 0 var(--s-8); }
.keyrow h2 { font-size: var(--t-20); }
.shapes { display: flex; flex-wrap: wrap; gap: var(--s-4) var(--s-16); font-size: var(--t-12); color: var(--muted); margin: 0; padding: 0; list-style: none; }
.shapes li { display: flex; align-items: center; gap: 6px; }
.ruler { display: flex; align-items: flex-end; justify-content: space-between; padding: 0 var(--s-16); margin-top: var(--s-8); }
.ticks { display: grid; grid-template-columns: repeat(6, 40px); }
.ticks span { font-size: var(--t-12); color: var(--muted); text-align: center; }
ol.cases { list-style: none; margin: 0; padding: 0; }
ol.cases li { margin: 0; }
a.case { display: block; min-height: var(--tap); padding: var(--s-12) var(--s-16); color: var(--ink); text-decoration: none;
  border-bottom: 1px solid rgba(122,135,153,.55); border-left: 1px solid transparent;
  transition: background var(--motion-ms) var(--motion-ease), border-color var(--motion-ms) var(--motion-ease), box-shadow var(--motion-ms) var(--motion-ease); }
a.case:hover, a.case:focus-visible { background: var(--surface); border-left-color: var(--accent); box-shadow: 0 1px 0 rgba(30,58,95,.08); }
a.case:focus-visible { outline: 3px solid var(--accent); outline-offset: -3px; }
.l1 { display: flex; align-items: baseline; gap: var(--s-8); }
.no { flex: none; font-size: var(--t-12); font-weight: 700; color: var(--accent); border: 1px solid var(--accent); border-radius: var(--radius); padding: 0 6px; background: var(--surface); letter-spacing: .04em; }
.name { font-family: var(--font-head); font-size: var(--t-20); font-weight: 700; color: var(--accent); overflow-wrap: anywhere; line-height: 1.2; }
.meta { margin: var(--s-4) 0 0; font-size: var(--t-14); color: var(--ink); }
.meta2 { margin: 0; font-size: var(--t-14); color: var(--muted); }
.dotsrow { display: flex; align-items: center; justify-content: space-between; margin-top: var(--s-8); }
.dots { display: grid; grid-template-columns: repeat(6, 40px); position: relative; }
.dots::before { content: ""; position: absolute; left: 20px; right: 20px; top: 50%; border-top: 1px solid var(--rule); transform: translateY(-.5px); }
.dots span { display: flex; justify-content: center; position: relative; background: transparent; }
.dots .dot { background: var(--surface); border-radius: 50%; }
.sum { font-size: var(--t-12); color: var(--muted); font-weight: 600; white-space: nowrap; }
footer { padding: var(--s-24) 0 var(--s-32); }
footer .powered { margin: 0; }
footer p.fine { margin: var(--s-8) 0 0; font-size: var(--t-12); color: var(--muted); }
"""

rows = []
for i, r in enumerate(BOARD):
    no = len(BOARD) - i
    st = states(r)
    nread = sum(1 for s in st if s == "read")
    aria = "Check-ins: " + ", ".join(f"{l} {WORD[s]}" for l, s in zip(LABELS, st))
    dots = "".join(f"<span>{dot(s)}</span>" for s in st)
    rows.append(f"""<li><a class="case" href="preview-pool.html?pool={E(r['pool_address'])}">
  <div class="l1"><span class="no">No.&nbsp;{no}</span><span class="name">{E(r['pool_name'])}</span></div>
  <p class="meta">{E(r['dex_id'])} &middot; rank {r['rank_at_entry']} at entry &middot; {usd(r['l0_usd'])} at entry</p>
  <p class="meta2">{E(r['group_label'])} &middot; {lookalikes(r['control_count'])}</p>
  <div class="dotsrow"><div class="dots" role="img" aria-label="{E(aria)}">{dots}</div><span class="sum">{nread} of 6 read</span></div>
</a></li>""")

board_body = f"""
<header class="top"><div class="wrap">
  <div class="tab">Evidence file &middot; pre-registered study</div>
  <h1>Trending Autopsy</h1>
  <p class="q">{E(QUESTION)}</p>
  <div class="statusbar"><p class="status" style="margin:0"><span class="live" aria-hidden="true">&#9679;</span><span>{E(STATUS_TEXT)}</span></p></div>
  <div class="sealrow"><p class="seal">Overall result sealed until 15 Dec 2026, 01:15 UTC</p></div>
</div></header>
<main class="wrap" style="padding:0">
  <div style="padding:0 var(--s-16)" class="keyrow">
    <h2>Open cases</h2>
    <ul class="shapes" aria-label="Check-in marks">
      <li>{dot('read',14)} read</li><li>{dot('due',14)} not yet due</li><li>{dot('missed',14)} missed</li>
    </ul>
  </div>
  <div class="ruler" aria-hidden="true"><div class="ticks">{''.join(f'<span>{l}</span>' for l in LABELS)}</div></div>
  <ol class="cases">
{chr(10).join(rows)}
  </ol>
</main>
<footer><div class="wrap">
  <p class="powered"><strong>Powered by CoinGecko</strong></p>
  <p class="fine">Dollar readings only. No verdict is shown on any case before the pre-registered scoring.</p>
</div></footer>
"""
(HERE / "preview-board.html").write_text(page("Trending Autopsy — Board (C: Lab report)", board_css, board_body))

# ================= POOL =================
cands = [r for r in BOARD if r["group_label"] == "Main group" and r["control_count"] == 3]
cands.sort(key=lambda r: -sum(1 for k in KEYS if r[f"chk_{k}_state"] == "read"))  # stable: newest first on ties
P = cands[0]
P_NO = len(BOARD) - BOARD.index(P)
pst = states(P)
pool_css = """
.back { display: inline-flex; align-items: center; min-height: var(--tap); font-size: var(--t-14); font-weight: 600; text-decoration: none; }
.back:hover { text-decoration: underline; }
header.top { padding: var(--s-8) 0 var(--s-16); border-bottom: 1px solid var(--rule); background: rgba(245,247,250,.92); }
.casetab { display: inline-block; font-size: var(--t-12); font-weight: 700; letter-spacing: .06em; color: var(--accent); border: 1px solid var(--accent); border-radius: var(--radius); padding: 1px 8px; background: var(--surface); }
h1 { font-size: var(--t-32); line-height: 1.1; margin: var(--s-8) 0 var(--s-4); overflow-wrap: anywhere; }
.sub { margin: 0 0 var(--s-16); color: var(--muted); font-size: var(--t-14); }
.sealrow { padding: var(--s-4); }
section { margin-top: var(--s-24); }
section > h2 { font-size: var(--t-20); margin-bottom: var(--s-8); }
.card { background: var(--surface); border: 1px solid var(--rule); border-left: 3px solid var(--accent); border-radius: var(--radius); }
dl { margin: 0; }
.fact { display: grid; grid-template-columns: 116px 1fr; gap: var(--s-8); padding: var(--s-12); border-bottom: 1px solid rgba(122,135,153,.4); }
.fact:last-child { border-bottom: 0; }
.fact dt { color: var(--muted); font-size: var(--t-14); }
.fact dd { margin: 0; color: var(--ink); font-size: var(--t-14); overflow-wrap: anywhere; }
.fact dd.big { font-size: var(--t-16); font-weight: 600; }
table { width: 100%; border-collapse: collapse; background: var(--surface); border: 1px solid var(--rule); border-left: 3px solid var(--accent); border-radius: var(--radius); }
caption { text-align: left; color: var(--muted); font-size: var(--t-12); padding-bottom: var(--s-8); }
th, td { text-align: left; padding: var(--s-12); border-bottom: 1px solid rgba(122,135,153,.4); font-size: var(--t-14); vertical-align: middle; }
thead th { font-size: var(--t-12); letter-spacing: .06em; text-transform: uppercase; color: var(--muted); font-weight: 600; padding-top: var(--s-8); padding-bottom: var(--s-8); }
tbody tr:last-child th, tbody tr:last-child td { border-bottom: 0; }
tbody th { font-weight: 600; }
td.st { white-space: nowrap; }
td.st span { display: inline-flex; align-items: center; gap: var(--s-8); }
td.rd { text-align: right; font-weight: 600; white-space: nowrap; }
td.rd.ph { color: var(--muted); font-weight: 400; }
.cta { display: flex; align-items: center; justify-content: space-between; min-height: var(--tap); padding: var(--s-12); background: var(--surface); border: 1px solid var(--accent); border-radius: var(--radius); font-weight: 600; text-decoration: none; color: var(--accent); font-size: var(--t-14); overflow-wrap: anywhere; transition: box-shadow var(--motion-ms) var(--motion-ease); }
.cta:hover { box-shadow: inset 3px 0 0 var(--accent); }
.note { margin: var(--s-8) 0 0; font-size: var(--t-12); color: var(--muted); }
footer { padding: var(--s-32) 0; }
footer .powered { margin: 0; }
"""
crow = []
for l, s in zip(LABELS, pst):
    if l == "entry":
        val = usd(P["l0_usd"]); cls = "rd"
    else:
        v = P[f"chk_{l}_l_usd"]
        if s == "read" and v is not None:
            val = usd(v); cls = "rd"
        else:
            val = "not yet due" if s == "due" else "missed"; cls = "rd ph"
    crow.append(f'<tr><th scope="row">{l}</th><td class="st"><span>{dot(s)}{WORD[s]}</span></td><td class="{cls}">{E(val)}</td></tr>')

pool_body = f"""
<header class="top"><div class="wrap">
  <a class="back" href="preview-board.html">&larr; Board</a>
  <div><span class="casetab">CASE No.&nbsp;{P_NO}</span></div>
  <h1>{E(P['pool_name'])}</h1>
  <p class="sub">{E(P['dex_id'])} &middot; rank {P['rank_at_entry']} at entry</p>
  <div class="sealrow"><p class="seal">No verdict on a single pool</p></div>
</div></header>
<main class="wrap">
  <section aria-labelledby="h-entry">
    <h2 id="h-entry">At entry</h2>
    <dl class="card">
      <div class="fact"><dt>Entered list</dt><dd>{E(when(P['t0']))}</dd></div>
      <div class="fact"><dt>Entry liquidity</dt><dd class="big">{usd(P['l0_usd'])}</dd></div>
      <div class="fact"><dt>Group</dt><dd>{E(P['group_label'])}</dd></div>
      <div class="fact"><dt>Lookalikes</dt><dd>{lookalikes(P['control_count'])}; their names are published after 15 Dec</dd></div>
    </dl>
  </section>
  <section aria-labelledby="h-chk">
    <h2 id="h-chk">Check-ins</h2>
    <table>
      <caption>Liquidity readings in US dollars. A reading appears only once its check-in is read.</caption>
      <thead><tr><th scope="col">Check</th><th scope="col">State</th><th scope="col" style="text-align:right">Reading</th></tr></thead>
      <tbody>
{chr(10).join(crow)}
      </tbody>
    </table>
  </section>
  <section aria-labelledby="h-src">
    <h2 id="h-src">Source</h2>
    <a class="cta" href="https://www.geckoterminal.com/solana/pools/{E(P['pool_address'])}" rel="noopener">View this pool on GeckoTerminal <span aria-hidden="true">&nearr;</span></a>
  </section>
</main>
<footer><div class="wrap"><p class="powered"><strong>Powered by CoinGecko</strong></p></div></footer>
"""
(HERE / "preview-pool.html").write_text(page(f"{P['pool_name']} — Case No. {P_NO} (C: Lab report)", pool_css, pool_body))

# ================= OG =================
og_css = """
html, body { width: 1200px; height: 630px; overflow: hidden; margin: 0; }
body { position: relative; background: var(--texture), var(--bg); background-color: var(--bg); }
.bar { position: absolute; left: 0; top: 0; bottom: 0; width: 14px; background: var(--accent); }
.col { position: absolute; left: 72px; top: 56px; width: 700px; }
.tab { font-size: 16px; }
h1 { font-size: 76px; line-height: 1.02; margin: 14px 0 22px; }
.q { font-size: 26px; line-height: 1.35; margin: 0 0 28px; color: var(--ink); font-family: var(--font-head); }
.stat { display: inline-flex; align-items: center; gap: 12px; background: var(--surface); border: 1px solid var(--rule); border-left: 4px solid var(--accent); padding: 12px 18px; font-size: 22px; font-weight: 600; }
.stat .live { color: var(--accent); font-size: 24px; line-height: 1; }
.seal { font-size: 22px; padding: 12px 18px; position: absolute; left: 72px; bottom: 96px; }
.motif { position: absolute; right: 72px; top: 190px; width: 330px; background: var(--surface); border: 1px solid var(--rule); border-top: 4px solid var(--accent); padding: 28px 24px 18px; }
.motif .row { display: grid; grid-template-columns: repeat(6, 1fr); position: relative; }
.motif .row::before { content: ""; position: absolute; left: 22px; right: 22px; top: 50%; border-top: 1px solid var(--rule); }
.motif .row span { display: flex; justify-content: center; position: relative; }
.motif .row .dot { background: var(--surface); border-radius: 50%; }
.cap { margin: 14px 0 0; font-size: 16px; color: var(--muted); text-align: center; }
.powered { position: absolute; left: 72px; bottom: 40px; font-size: 18px; margin: 0; }
"""
og_states = ["read", "read", "read", "due", "due", "due"]
og_dots = "".join(f"<span>{dot(s, 40)}</span>" for s in og_states)
og_body = f"""
<div class="bar"></div>
<div class="col">
  <div class="tab">Evidence file &middot; pre-registered study</div>
  <h1>Trending Autopsy</h1>
  <p class="q">{E(QUESTION)}</p>
  <p class="stat" style="margin:0"><span class="live" aria-hidden="true">&#9679;</span><span>{E(STATUS_TEXT)}</span></p>
</div>
<div class="motif" aria-hidden="true">
  <div class="row">{og_dots}</div>
  <p class="cap">entry, 1h, 6h, 24h, 48h, 72h</p>
</div>
<p class="seal">Overall result sealed until 15 Dec 2026, 01:15 UTC</p>
<p class="powered"><strong>Powered by CoinGecko</strong></p>
"""
(HERE / "preview-og.html").write_text(page("Trending Autopsy — link preview (C: Lab report)", og_css, og_body))

print("N_OPEN", N_OPEN, "NEXT_MIN", NEXT_MIN, "pool:", P["pool_name"], "No.", P_NO)
