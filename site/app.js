// Fetch, route, draw. Every string from the database goes in as a text node.
import { boardUrl, resultUrl, statusUrl } from "./contract.js";
import { SUPABASE_KEY, SUPABASE_URL } from "./config.js";
import * as m from "./model.js";

const PAGE = 1000; // most rows one request returns
const REFRESH_MS = 5 * 60 * 1000;
const REPO = "https://github.com/Charles98-deg/long-tail-autopsy";
const $ = (id) => document.getElementById(id);

// Each source is undefined while loading and null when it could not be read.
const data = { board: undefined, result: undefined, status: undefined };
let query = "";

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) node.setAttribute(k, v);
  node.append(...children.filter((c) => c !== null && c !== false && c !== undefined));
  return node;
}
const p = (...c) => el("p", {}, ...c);
const note = (...c) => el("p", { class: "meta" }, ...c);
const h1 = (text, cls = "") => el("h1", { class: cls }, text);
const h2 = (text) => el("h2", {}, text);
const list = (tag, items) => el(tag, {}, ...items.map((i) => el("li", {}, i)));
const ledger = (pairs) =>
  el("dl", { class: "ledger" }, ...pairs.map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v))));
const outLink = (href, text) => el("a", { class: "tap", href, rel: "noopener noreferrer" }, text);
const inLink = (href, text) => el("a", { class: "tap", href }, text);
const badges = (names) => names.map((n) => el("span", { class: n === "Tracking" ? "badge" : "badge dashed" }, n));

function copyButton(label, text) {
  const button = el("button", { type: "button" }, label);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Copy failed: select the text instead";
    }
  });
  return button;
}

function failed(what) {
  const retry = el("button", { type: "button" }, "Try again");
  retry.addEventListener("click", load);
  return [p(`Could not read ${what}. The fault is in the connection or on our side; it does not mean there is no data.`), retry];
}

const views = () => {
  const numbers = m.caseNumbers(data.board);
  return data.board.map((r) => ({ ...m.poolView(r, Date.now()), no: numbers.get(r.pool_address) }));
};

// The one red mark per screen: a static seal. The date stays on one line.
function seal(text) {
  const i = text.indexOf(" until ");
  return el("p", { class: "seal" }, ...(i < 0 ? [text] : [text.slice(0, i + 7), el("span", {}, text.slice(i + 7))]));
}

// Check-in dots: filled = read, hollow = not yet due, crossed = missed. Words travel with them.
const STATE_WORD = { read: "read", "missed (request failed)": "missed", "not yet due": "not yet due" };
const dotClass = (state) => (state === "read" ? "read" : state === "not yet due" ? "due" : "missed");
const dot = (state) => el("span", { class: `dot ${dotClass(state)}` });
const dots = (v) => el("span", { class: "dots", role: "img",
  "aria-label": `${v.read} of ${v.checks.length} check-ins read: ${v.checks.map((c) => `${c.label.toLowerCase()} ${STATE_WORD[c.state] ?? c.state}`).join(", ")}.` },
  ...v.checks.map((c) => dot(c.state)));

// ---- Board ----

function caseRow(v) {
  const lookalikes = `${v.lookalikes} ${v.lookalikes === 1 ? "lookalike" : "lookalikes"}`;
  return el("li", {}, el("a", { class: "case", href: `#pool/${v.address}` },
    el("span", { class: "case-head" },
      el("span", { class: "no" }, `No. ${v.no}`),
      el("span", { class: "name", title: v.name }, v.name),
      el("span", { class: "liq" }, v.entry)),
    el("span", { class: "sub" }, `${v.dex} · ${v.rank} · ${v.outside ? "Outside main group" : "Main group"}`),
    el("span", { class: "dotline" }, dots(v), el("span", { class: "count" }, `${v.read} of ${v.checks.length} read · ${lookalikes}`))));
}

function sourceLinks(address) {
  const l = m.links(address);
  return l && el("div", {}, p(outLink(l.gecko, "View on GeckoTerminal ↗")), p(outLink(l.solscan, "View on Solscan ↗")));
}

const notInStudy = (address) => [
  el("div", { class: "badges" }, ...badges(["Not in study"])),
  p("We have no record of this address among the trending pools we follow. That says nothing about the pool itself."),
  el("p", { class: "address" }, address),
  sourceLinks(address),
].filter(Boolean);

function boardView() {
  const head = [h1("Do trending pools lose their money more often than lookalikes?")];
  if (!data.result?.length) head.push(seal(m.SEAL_BOARD));
  const about = [
    p("We follow young pools that enter CoinGecko’s trending list for 72 hours, next to up to three lookalike pools that were not on it."),
    p(inLink("#finding", "The answer is counted once, on 15 Dec →")),
  ];
  if (data.board === undefined) return [...head, p("Loading pools."), ...about];
  if (data.board === null) return [...head, ...failed("the pool list"), ...about];
  const all = views();
  if (!all.length) {
    return [...head, p(`No pool is in the study yet. Collection started ${m.utc(m.COLLECTION_START)}; a pool appears here after it enters the trending list and its first reading succeeds.`), ...about];
  }
  const input = el("input", { id: "find", type: "search", placeholder: "Find a pool", "aria-label": "Find a pool we follow, by name or address", autocomplete: "off", spellcheck: "false" });
  input.value = query;
  const results = el("div", { "aria-live": "polite" });
  const draw = () => {
    const found = m.search(all, query);
    if (found.notInStudy) results.replaceChildren(...notInStudy(found.notInStudy));
    else if (!found.rows.length) results.replaceChildren(p("No followed pool matches. Paste the full pool address to check whether it is in the study."));
    else results.replaceChildren(
      el("p", { class: "legend" },
        dot("read"), " read  ", dot("not yet due"), " not yet due  ", dot("missed (request failed)"), " missed. ",
        `${found.rows.length} followed, newest first. Dots: entry, 1h, 6h, 24h, 48h, 72h. Dollar figure: liquidity at entry.`),
      el("ul", { class: "cases" }, ...found.rows.map(caseRow)));
  };
  input.addEventListener("input", () => { query = input.value; draw(); });
  draw();
  return [...head, el("div", { class: "find" }, h2("Cases"), input), results, ...about];
}

// ---- Pool ----

// Dots on a dollar scale starting at $0. No threshold line, no percentages.
function chart(v) {
  const svg = (tag, attrs, text) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, val] of Object.entries(attrs)) node.setAttribute(k, val);
    if (text) node.textContent = text;
    return node;
  };
  const top = v.dots.reduce((a, b) => (b.value > a.value ? b : a));
  const x = (slot) => 24 + slot * 54;
  const root = svg("svg", { class: "chart", viewBox: "0 0 320 170", role: "img",
    "aria-label": `Chart of readings in dollars: ${v.dots.map((d) => `${v.checks[d.slot].label} ${d.text}`).join(", ")}.` });
  root.append(svg("line", { x1: 0, x2: 320, y1: 140, y2: 140 }),
    svg("text", { x: 0, y: 12 }, `top of scale ${top.text}`),
    svg("text", { x: 0, y: 136 }, "$0"));
  for (const d of v.dots) root.append(svg("circle", { cx: x(d.slot), cy: 140 - (d.value / top.value) * 110, r: 5 }));
  v.checks.forEach((c, i) => root.append(svg("text", { x: x(i), y: 160, "text-anchor": "middle" }, c.label === "Entry" ? "entry" : c.label)));
  return root;
}

function shareButton() {
  const button = el("button", { type: "button" }, "Share this pool");
  button.addEventListener("click", async () => {
    try {
      if (navigator.share) await navigator.share({ title: "Trending Autopsy", url: location.href });
      else {
        await navigator.clipboard.writeText(location.href);
        button.textContent = "Link copied";
      }
    } catch (e) {
      if (e.name !== "AbortError") button.textContent = "Could not share: copy the address bar";
    }
  });
  return button;
}

function poolView(address) {
  const back = p(inLink("#board", "← Board"));
  if (!address) return [back, h1("Not a pool address"), p("The link does not contain a Solana pool address.")];
  if (data.board === undefined) return [back, h1("Pool"), p("Loading.")];
  if (data.board === null) return [back, h1("Pool"), ...failed("the pool list")];
  const v = views().find((x) => x.address === address);
  if (!v) return [back, h1("Not in study"), ...notInStudy(address)];
  return [
    back,
    el("div", { class: "badges" }, el("span", { class: "no" }, `No. ${v.no}`), ...badges(v.badges), el("span", { class: "meta" }, [v.progress, v.next].filter(Boolean).join(" · "))),
    h1(v.name, "pool-name"),
    seal(m.SEAL_POOL),
    el("p", { class: "address" }, v.address),
    copyButton("Copy address", v.address),
    p(`This pool entered CoinGecko’s trending list when it was ${v.age} old. We read how much money is in it at 1h, 6h, 24h, 48h and 72h after that.`),
    h2("Money in the pool"),
    v.dots.length ? chart(v) : p("No dollar reading to draw."),
    note("Dots are real readings only. No line is drawn between checks."),
    h2("Check-ins"),
    el("dl", { class: "ledger" }, ...v.checks.map((c) => el("div", {}, el("dt", {}, dot(c.state), c.label), el("dd", {}, c.text)))),
    h2("Lookalikes that did not trend"),
    p(v.lookalikes
      ? `Lookalikes picked for this pool: ${v.lookalikes} (up to three). Their names and readings are published after the 15 Dec scoring.`
      : "No lookalikes are recorded for this pool."),
    h2("At entry"),
    ledger([
      ["Entered", v.entered],
      ["Exchange", v.dex],
      ["Rank on the list", v.rank],
      ["Age", v.age],
      ["Liquidity", v.entry],
      ["Share of the token’s liquidity", v.share],
      ["Group", v.outside ? "Outside main group" : "Main group"],
    ]),
    sourceLinks(v.address),
    shareButton(),
  ];
}

// ---- Finding ----

function counts() {
  if (data.board === undefined) return p("Loading counts.");
  if (data.board === null) return p("Could not read the pool list, so no counts are shown.");
  if (!data.board.length) return p("No pool is in the study yet.");
  const c = m.followCounts(views());
  return el("div", {},
    ledger([
      ["Trending pools followed", String(c.pools)],
      ["of them outside main group", String(c.outside)],
      ["Lookalikes picked", String(c.lookalikes)],
      ["Check-ins read, trending pools", String(c.read)],
      ["Check-ins missed, trending pools", String(c.missed)],
    ]),
    note("Counts only. A check-in includes the reading at entry."));
}

function beforeResult() {
  return [
    h1("When a young Solana pool starts trending on CoinGecko, is it more likely to lose its money?"),
    seal(m.SEAL_BOARD),
    ...(data.result === null
      ? failed("whether the result is out")
      : [p("The answer is due on 15 Dec 2026. If the scoring run fails, it will be stated as pending.")]),
    h2("Being followed"),
    counts(),
    h2("Why there is no running score"),
    p("A score that moves every hour tempts people to stop the moment it looks good. The rules were fixed before any data came in, and the answer is counted once."),
    p(inLink("#method", "Read the method in plain English →")),
    h2("Timeline (UTC)"),
    ledger([
      ["8 Dec 19:30", "watcher switched on"],
      ["11 Dec 23:59", "last time a pool can enter"],
      ["14 Dec 23:59", "last 72-hour checks due"],
      ["15 Dec", "scored once, 01:15–06:00"],
    ]),
  ];
}

function afterResult(row) {
  const r = m.resultView(row);
  return [
    h1("Did young pools lose their money more often after trending?"),
    note(`Scored ${r.scored} · ${r.label}`),
    p(el("strong", {}, r.verdict)),
    h2("Share that lost 80% or more within 72 hours"),
    p("Trending pools"),
    el("p", { class: "big" }, r.trending),
    p("Lookalikes that did not trend"),
    el("p", { class: "big" }, r.control),
    ledger([
      ["Difference", r.difference],
      ["95% range", r.range],
      ["Matched sets", r.sets],
    ]),
    h2("What this does and does not say"),
    list("ul", [
      "It covers pools up to 48 hours old, created after collection started, holding at least 80% of their token’s liquidity, that entered the top 40 by 11 Dec 2026.",
      "“Lost 80% or more” means the pool and the token’s total liquidity both fell that far at the same check. It does not tell a rug pull from a price crash.",
      "Each trending pool counts once; its lookalikes share one pool’s weight between them.",
      "One window, not replicated. It shows what happened, not why.",
      "The share of pools with unknown results is not shown on this page.",
    ]),
    h2("Cite this"),
    el("p", { class: "cite" }, r.citation),
    copyButton("Copy citation", `${r.citation} ${location.origin}${location.pathname}#finding`),
    h2("Download"),
    el("a", { class: "button", download: "trending-autopsy-summary.csv", href: `data:text/csv;charset=utf-8,${encodeURIComponent(r.csv)}` }, "Summary (CSV)"),
    note("Our summary numbers only. CoinGecko’s raw data is not shared."),
    p(inLink("#method", "Method →")),
  ];
}

function findingView() {
  if (data.result === undefined) return [h1("Finding"), p("Loading.")];
  return data.result?.length ? afterResult(data.result[0]) : beforeResult();
}

// ---- Method ----

function methodView() {
  const step = (title, body) => el("span", {}, el("strong", {}, `${title}. `), body);
  const status = (name, meaning) => el("div", {}, el("div", { class: "badges" }, ...badges([name])), p(meaning));
  return [
    h1("How we measure it, in five steps"),
    p("The rules were written down before any data came in, so the answer cannot be bent to fit a story."),
    list("ol", [
      step("Watch the list", "Every 15 minutes we read CoinGecko’s Solana trending lists. A pool enters when it is first seen in the top 40 of the 24-hour list."),
      step("Pick the young ones", `The pool must be up to 48 hours old, with usable liquidity readings. Pools whose base token is SOL, a stablecoin or a liquid staking token are left out, as are launch pools that have not finished their bonding curve. The main group is pools created after collection started (${m.utc(m.COLLECTION_START)}) that hold at least 80% of their token’s liquidity.`),
      step("Find lookalikes", "At that moment we draw up to three pools on the same exchange, in the same age and liquidity band, that have not been seen on the trending lists. The draw is fixed by a hash, not picked by hand."),
      step("Check back five times", "We read every followed pool and lookalike at 1h, 6h, 24h, 48h and 72h after entry."),
      step("Count once", "A pool counts as having lost its money if, at the same check, both the pool’s liquidity and the token’s total across all its pools are at 20% or less of the entry reading. This is counted in one run on 15 Dec."),
    ]),
    p("A directional claim needs at least 100 comparable matched sets and a 95% range that excludes zero. Otherwise the result is labelled exploratory or not distinguishable."),
    h2("Until the scoring run"),
    p("No pool is given a result and no comparison is computed. You see raw dollar readings for trending pools, and only the number of lookalikes. A reader can still work out one pool’s own change from its readings."),
    h2("Statuses"),
    status("Tracking", "At least one check is not yet due."),
    status("Missed check", "A check’s request did not succeed within 60 minutes of its due time. It is never taken later."),
    status("Outside main group", "Followed and shown, but not in the main count: created before collection started, or holding less than 80% of its token’s liquidity at entry."),
    status("Not in study", "A searched address that has no record here."),
    p("A check shown as “read —” was answered, but with no usable value."),
    h2("Honest limits"),
    list("ul", [
      "Not causal. The trending list mixes attention with CoinGecko’s own screening, and matching cannot remove that.",
      "Liquidity in dollars falls when the price falls, even if nobody removes anything.",
      "How CoinGecko computes pool liquidity on PumpSwap and Meteora DAMM v2 is unverified.",
      "One window of a few days, with no replication and no check of how the groups moved before entry.",
      "A short window means fewer pools; there may be too few for any claim.",
    ]),
    h2("Record (UTC)"),
    ledger([
      ["Rules first committed", "1 Dec 2026 · 4fcfcb2"],
      ["Analysis freeze", "8 Dec 17:11 · c1b5109"],
      ["Collection start", "8 Dec 19:30:01"],
      ["Collector code", "7f2d773"],
    ]),
    note("One bug fix to the collector came after the freeze and before collection started; it changed no threshold, cohort or definition."),
    p(outLink(`${REPO}/blob/main/docs/METHODOLOGY.md`, "Full method and change log ↗")),
    p(outLink(`${REPO}/blob/main/docs/METHODOLOGY_AMENDMENT_2026-12-07.md`, "Amendment of 7 Dec, which wins where they differ ↗")),
  ];
}

// ---- Shell ----

const TITLES = { board: "Board", pool: "Pool", finding: "Finding", method: "Method" };

function render() {
  const route = m.parseRoute(location.hash);
  const build = { board: boardView, pool: () => poolView(route.address), finding: findingView, method: methodView };
  $("main").replaceChildren(...build[route.view]().filter(Boolean));
  document.title = `${TITLES[route.view]} · Trending Autopsy`;
  for (const a of document.querySelectorAll(".tabs a")) {
    if (a.dataset.view === route.view) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

function header() {
  const row = data.status?.[0];
  const stamp = row ? `Last updated ${m.utc(row.last_run_at)}` : "";
  if ($("stamp").textContent !== stamp) $("stamp").textContent = stamp;
  let line = { live: false, text: "" };
  if (data.status === null) line = { live: false, text: "○ NOT LIVE · could not check the watcher" };
  else if (data.status) line = m.liveLine(row ?? null, Array.isArray(data.board) ? views() : null, Date.now());
  // The round mark is colour-coded but the words LIVE / NOT LIVE and its fill carry the meaning.
  if ($("live").textContent !== line.text) {
    $("live").replaceChildren(...(line.text ? [el("span", { class: "mark", "aria-hidden": "true" }, line.text.slice(0, 1)), line.text.slice(1)] : []));
  }
  $("live").classList.toggle("off", !line.live);
  let text = "";
  if (data.status === null) text = "Could not check when the data was last updated, so it may be out of date.";
  else if (data.status) text = m.banner(row ?? null, Date.now()) ?? "";
  // Only touch the live region when the words change, so it is not re-announced.
  if ($("banner").textContent !== text) $("banner").textContent = text;
}

async function read(url) {
  const res = await fetch(url, { headers: { apikey: SUPABASE_KEY }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const rows = await res.json();
  if (!Array.isArray(rows)) throw new Error("not a list");
  return rows;
}

async function readBoard() {
  const rows = new Map();
  for (let offset = 0; ; offset += PAGE) {
    const page = await read(`${boardUrl(SUPABASE_URL)}&limit=${PAGE}&offset=${offset}`);
    for (const r of page) rows.set(r.pool_address, r);
    if (page.length < PAGE) return [...rows.values()];
  }
}

const snapshot = () => JSON.stringify([data.board, data.result].map((d) => (d === undefined ? "loading" : d)));

// A failed refresh keeps the rows already shown; a failed heartbeat says so.
async function load() {
  const before = snapshot();
  const one = async (key, get) => {
    try {
      data[key] = await get();
    } catch {
      data[key] = key === "status" ? null : data[key] ?? null;
    }
  };
  await Promise.all([
    one("board", readBoard),
    one("result", () => read(resultUrl(SUPABASE_URL))),
    one("status", () => read(statusUrl(SUPABASE_URL))),
  ]);
  header();
  // Do not redraw under someone who is typing.
  if (before !== snapshot() && document.activeElement?.id !== "find") render();
}

addEventListener("hashchange", () => {
  render();
  scrollTo(0, 0);
  $("main").focus({ preventScroll: true });
});
render();
load();
setInterval(load, REFRESH_MS);
setInterval(header, 30 * 1000); // "next check in N min" moves between loads
