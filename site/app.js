// Fetch, route, draw. Every string from the database goes in as a text node.
import { boardUrl, coinsUrl, resultUrl, scoreboardUrl, statusUrl } from "./contract.js";
import { SUPABASE_KEY, SUPABASE_URL, X_URL } from "./config.js";
import * as m from "./model.js";
import * as sol from "./solana.js";

const PAGE = 1000; // most rows one request returns
const REFRESH_MS = 5 * 60 * 1000;
const REPO = "https://github.com/Charles98-deg/long-tail-autopsy";
const $ = (id) => document.getElementById(id);

// Each source is undefined while loading and null when it could not be read.
const data = { board: undefined, result: undefined, status: undefined, coins: undefined, scoreboard: undefined };
let query = "";

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) node.setAttribute(k, v);
  node.append(...children.filter((c) => c !== null && c !== false && c !== undefined));
  return node;
}
const p = (...c) => el("p", {}, ...c);
const loading = (text) => el("p", { class: "loading" }, text);
const note = (...c) => el("p", { class: "meta" }, ...c);
const h1 = (text, cls = "") => el("h1", { class: cls }, text);
const h2 = (text, id) => el("h2", id ? { id, tabindex: "-1" } : {}, text);
const list = (tag, items) => el(tag, {}, ...items.map((i) => el("li", {}, i)));
const ledger = (pairs) =>
  el("dl", { class: "ledger" }, ...pairs.map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v))));
// Links that leave the site carry an "opens elsewhere" mark; links that move on in the site can carry an arrow.
const outLink = (href, text) => el("a", { class: "tap", href, rel: "noopener noreferrer" }, text, icon("out", "mark"));
const inLink = (href, text, mark) => el("a", { class: "tap", href }, text, ...(mark ? [icon(mark, "mark")] : []));
const badges = (names) => names.map((n) => el("span", { class: n === "Watching" ? "badge" : "badge dashed" }, n));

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
  return [el("p", { class: "error" }, `Could not read ${what}. The fault is in the connection or on our side; it does not mean there is no data.`), retry];
}

const views = () => {
  const numbers = m.caseNumbers(data.board);
  return data.board.map((r) => ({ ...m.poolView(r, Date.now()), no: numbers.get(r.pool_address) }));
};

// The badge, once per screen: static text, never driven by a reading. The date stays on one line.
function seal(text, name = "lock") {
  const i = text.search(/\d{1,2} Dec 2026/);
  return el("p", { class: "lock" }, icon(name), el("span", {}, ...(i < 0 ? [text] : [text.slice(0, i), el("b", {}, text.slice(i))])));
}

// Live study progress: counts from the public board only, never an outcome.
function progressEl(all) {
  if (data.board === undefined) return el("p", { class: "loading" }, "Loading the study’s progress.");
  if (data.board === null) return el("div", {}, ...failed("the study’s progress"));
  const now = Date.now();
  const pr = m.studyProgress(all, now);
  const row = (value, label) => el("div", {}, el("b", {}, value), el("span", {}, label));
  // Width set through the style object, not a style attribute, so the locked CSP (style-src 'self') allows it.
  const fill = el("span", {});
  fill.style.width = `${pr.coins ? Math.round((pr.finished / pr.coins) * 100) : 0}%`;
  return el("div", { class: "progress" },
    el("div", { class: "stats" },
      row(String(pr.coins), "trending coins in the study"),
      row(String(pr.comparisons), "comparison coins that did not trend"),
      row(`${pr.finished} of ${pr.coins}`, "coins that have finished their 72 hours")),
    el("div", { class: "meter", role: "progressbar", "aria-label": "Coins that have finished their 72 hours", "aria-valuemin": "0", "aria-valuemax": String(pr.coins), "aria-valuenow": String(pr.finished) },
      fill),
    el("p", { class: "sectionlede" }, m.progressLine(pr, now)),
    el("p", { class: "sectionlede" }, m.earlyLine(pr)));
}

// ---- Drawn icons: one stroke, one weight ----

const SVGNS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs, text) => {
  const node = document.createElementNS(SVGNS, tag);
  for (const [k, val] of Object.entries(attrs)) node.setAttribute(k, val);
  if (text) node.textContent = text;
  return node;
};
const ICONS = {
  watch: [["path", { d: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" }], ["circle", { cx: 12, cy: 12, r: 3 }]],
  compare: [["path", { d: "M4 20h16M7 20V11M12 20V4M17 20v-6" }]],
  clock: [["circle", { cx: 12, cy: 12, r: 9 }], ["path", { d: "M12 7v5l3 2" }]],
  lock: [["rect", { x: 5, y: 11, width: 14, height: 9, rx: 2 }], ["path", { d: "M8 11V8a4 4 0 0 1 8 0v3" }]],
  // Direction marks, drawn in the same 24px grid and stroke as the icons above (no text glyphs).
  chevron: [["path", { d: "M9 6l6 6-6 6" }]],
  right: [["path", { d: "M5 12h14M13 6l6 6-6 6" }]],
  left: [["path", { d: "M19 12H5M11 6l-6 6 6 6" }]],
  out: [["path", { d: "M7 17L17 7M8 7h9v9" }]],
};
function icon(name, extra = "") {
  const s = svgEl("svg", { class: `icon${extra ? ` ${extra}` : ""}`, viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" });
  for (const [tag, attrs] of ICONS[name]) s.append(svgEl(tag, attrs));
  return s;
}

// Check-in dots: filled = done, hollow = not yet, crossed = missed. Words travel with them.
const STATE_WORD = { read: "done", "missed (request failed)": "missed", "not yet due": "not yet" };
const dotClass = (state) => (state === "read" ? "read" : state === "not yet due" ? "due" : "missed");
const dot = (state) => el("span", { class: `dot ${dotClass(state)}` });
const dots = (v) => el("span", { class: "dots", role: "img",
  "aria-label": `${v.read} of ${v.checks.length} check-ins done: ${v.checks.map((c) => `${c.label.toLowerCase()} ${STATE_WORD[c.state] ?? c.state}`).join(", ")}.` },
  ...v.checks.map((c) => dot(c.state)));

// ---- Words we explain, in one place ----

const GLOSSARY = [
  ["Coin", "Here, a token that trades on Solana, a crypto network. Each coin trades in a “pool”: a pot of money on an exchange."],
  ["Money inside", "The dollar value in that pot, as CoinGecko reports it. When it shrinks, the coin gets harder to sell."],
  ["Trending list", "CoinGecko’s list of coins that people are suddenly looking at. We use its top 40."],
  ["Comparison coin", "A similar coin (same exchange, age and size) that was not on the trending list. It is our fair comparison."],
  ["Check-in", "One moment when we look at a coin’s money: at the start, then after 1, 6, 24, 48 and 72 hours."],
  ["Counted", "Coins whose pool was created after we started watching and that hold most of the coin’s money in this pot. The others are shown, not counted."],
];
function glossary() {
  return el("details", { class: "explain" }, el("summary", {}, "What do these words mean?"),
    el("dl", {}, ...GLOSSARY.map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v)))));
}

// ---- Shared pieces ----

const EXCHANGES = { pumpswap: "PumpSwap", "meteora-damm-v2": "Meteora DAMM v2", raydium: "Raydium", orca: "Orca", "raydium-clmm": "Raydium CLMM" };
const exchange = (id) => EXCHANGES[id] ?? (id ? id.charAt(0).toUpperCase() + id.slice(1) : id);
const grad = (text) => el("span", { class: "grad" }, text);
const btn = (href, text, kind = "primary") => el("a", { class: `btn ${kind}`, href }, text);

// One bar per check-in, dollars only, nothing joins them. Bars start at $0 and share one scale.
function bars(v) {
  const top = Math.max(...v.dots.map((d) => d.value), 0);
  return el("ul", { class: "bars" }, ...v.checks.map((c) => {
    const pct = c.value !== null && top > 0 ? Math.max(1.5, (c.value / top) * 100) : 0;
    const bar = svgEl("svg", { class: "hbar", viewBox: "0 0 100 10", preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false" });
    bar.append(svgEl("rect", { class: "track", x: 0, y: 0, width: 100, height: 10, rx: 2 }));
    if (pct) bar.append(svgEl("rect", { class: "fill", x: 0, y: 0, width: pct.toFixed(1), height: 10, rx: 2 }));
    const known = c.value !== null;
    return el("li", {}, el("span", { class: "bl" }, dot(c.state), c.label), bar, el("span", { class: known ? "bv" : "bv none" }, known ? c.text : (STATE_WORD[c.state] ?? c.text)));
  }));
}

// One table row per coin (List / Index pattern). Raw dollars only: start and latest side by side.
function caseRow(v) {
  const last = m.latestRead(v);
  const cell = (label, ...c) => el("td", { role: "cell", "data-label": label }, ...c);
  return el("tr", { role: "row" },
    el("th", { scope: "row", role: "rowheader", class: "coin" },
      el("a", { class: "rowlink", href: `#pool/${v.address}`, title: v.name }, el("span", { class: "name" }, v.name)),
      el("span", { class: "sub" }, `${v.rank} on the list · ${exchange(v.dex)}`)),
    cell("Joined", el("span", { class: "when" }, v.entered)),
    cell("At start", el("b", { class: "num" }, v.entry)),
    cell(last ? `Latest (${v.checks[last.slot].label})` : "Latest",
      last ? el("b", { class: "num" }, last.text) : el("span", { class: "none" }, "not yet"),
      last ? el("span", { class: "sub" }, v.checks[last.slot].label) : null),
    cell("Check-ins", el("span", { class: "dotline" }, dots(v), el("span", { class: "count" }, `${v.read} of ${v.checks.length}`))),
    cell("Comparisons", el("span", { class: "num small" }, String(v.lookalikes))),
    cell("Group", el("span", { class: v.outside ? "group out" : "group" }, v.outside ? "Shown, not counted" : "Counted")),
    el("td", { role: "cell", class: "go", "aria-hidden": "true" }, icon("chevron", "mark")));
}

const COLUMNS = ["Coin", "Joined", "At start", "Latest", "Check-ins", "Comparisons", "Group", ""];
function frame(caption, ...body) {
  return frameWith({}, caption, ...body);
}
// busy: true while the rows are placeholders, so screen readers wait for the real list.
function frameWith(attrs, caption, ...body) {
  return el("div", { class: "frame", ...attrs }, el("div", { class: "table-scroll" },
    el("table", { class: "cases", role: "table" },
      el("caption", { class: "sr" }, caption),
      el("thead", { role: "rowgroup" }, el("tr", { role: "row" }, ...COLUMNS.map((c) => el("th", { scope: "col", role: "columnheader" }, c)))),
      el("tbody", { role: "rowgroup" }, ...body))));
}

function skeletonRows(n = 6) {
  return Array.from({ length: n }, () => el("tr", { class: "skeleton", "aria-hidden": "true" },
    ...COLUMNS.map(() => el("td", {}, el("span", { class: "bone" })))));
}

function sourceLinks(address) {
  const l = m.links(address);
  return l && el("div", { class: "links" }, outLink(l.gecko, "See the live chart on GeckoTerminal"), outLink(l.solscan, "Check it on Solscan, the public Solana record"));
}

const notInStudy = (address) => [
  el("div", { class: "badges" }, ...badges(["Not tracked"])),
  p("We have no record of this address among the coins we follow. That says nothing about the coin itself."),
  el("p", { class: "address" }, address),
  sourceLinks(address),
  h2("Checked on Solana"),
  note("Read straight from the Solana blockchain, not through CoinGecko. Works for any Solana pool address."),
  solanaBlock(address),
].filter(Boolean);

function countdownEl() {
  const cell = (key, label) => el("div", {}, el("b", { "data-cd": key }, "0"), el("span", {}, label));
  const box = el("div", { class: "countdown", role: "timer", "aria-label": "Time until the first results are counted" },
    cell("days", "days"), cell("hours", "hours"), cell("minutes", "minutes"), cell("seconds", "seconds"));
  tickCountdowns(box);
  return box;
}
function tickCountdowns(root = document) {
  const c = m.countdown(Date.now());
  for (const n of root.querySelectorAll("[data-cd]")) {
    const text = String(c[n.dataset.cd]);
    if (n.textContent !== text) n.textContent = text;
  }
}

function calendarLink() {
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Trending Autopsy//EN", "BEGIN:VEVENT", "UID:answer-2026-12-15@trending-autopsy",
    "DTSTAMP:20261210T000000Z", "DTSTART:20261215T011500Z", "DTEND:20261215T061500Z",
    "SUMMARY:Trending Autopsy: first results are counted", `DESCRIPTION:One count of every Solana coin we followed. ${location.origin}${location.pathname}#answer`,
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  return el("a", { class: "btn secondary", download: "trending-autopsy-answer.ics", href: `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}` }, "Add 15 Dec to my calendar");
}

// ---- Landing ----

const STEPS = [
  ["watch", "Watch", "Every 15 minutes we check CoinGecko’s list of Solana coins that are suddenly popular, and note how much money is inside each one."],
  ["compare", "Compare", "For each popular coin we pick up to three similar coins that did not trend, as a fair comparison."],
  ["lock", "Reveal", "We check every coin again after 1, 6, 24, 48 and 72 hours. The first results are counted on 15 Dec. After that, each new coin’s result is published when its 72 hours end, and a scoreboard updates every day."],
];

function liveNumbers(all) {
  const c = all ? m.followCounts(all) : null;
  const cd = m.countdown(Date.now());
  const num = (value, label) => el("div", {}, el("b", {}, value), el("span", {}, label));
  return el("div", { class: "stats" },
    num(c ? String(c.pools) : "…", "coins followed"),
    num(c ? String(c.read) : "…", "check-ins done"),
    num(cd.done ? "Today" : String(cd.days), cd.done ? "first results are counted" : cd.days === 1 ? "day until first results" : "days until first results"));
}

// Rolling rules v1: the daily scoreboard (items 9 to 13). Window 2 only, never pooled with window 1.
function rollingEl() {
  const opens = Date.parse("2026-12-15T01:15:00Z");
  if (data.scoreboard === undefined) return loading("Loading the daily scoreboard.");
  const row = Array.isArray(data.scoreboard) ? data.scoreboard[0] : null;
  const sb = m.scoreboardView(row);
  if (!sb) {
    return el("div", { class: "rolling" },
      p(Date.now() < opens
        ? "From 15 Dec 01:15 UTC a second window opens: each new trending coin gets its own result when its 72 hours end, and a scoreboard is written every day."
        : "The daily scoreboard appears after its first run, once coins from the second window finish their 72 hours."),
      note("A firm yes or no is allowed only at three fixed checks (74, 111 and 148 comparisons), with an error budget spread across them, so looking every day cannot produce a false alarm."));
  }
  return el("div", { class: "rolling" },
    el("p", { class: "lede" }, sb.head),
    el("p", {}, el("strong", {}, sb.label)),
    note(`Scoreboard of ${sb.day} (UTC). Range for information only (95%): ${sb.range}.${sb.limited ? " More than 15% of results are not enough data." : ""}`));
}

function homeView() {
  const all = Array.isArray(data.board) ? views() : null;
  const hero = el("section", { class: "hero" },
    el("h1", {}, "Do Solana coins get drained ", grad("after they trend"), "?"),
    el("p", { class: "lede" }, "If you buy a coin when it trends on CoinGecko, how likely is it to lose 80% or more of the money inside it within 3 days? We follow every young Solana coin that trends for three days, next to similar coins that didn’t, and count the difference."),
    el("div", { class: "actions" }, btn("#tracker", "Open tracker"), btn("#method", "How it works", "secondary")),
    liveNumbers(all));
  const cards = el("section", { class: "block" },
    el("h2", {}, "Three steps, one fair comparison"),
    el("ul", { class: "steps" }, ...STEPS.map(([name, title, body]) =>
      el("li", {}, el("span", { class: "step-icon" }, icon(name)), el("h3", {}, title), el("p", {}, body)))));
  const pick = all ? m.storyPick(all) : null;
  const journey = pick && el("section", { class: "block" },
    el("h2", {}, "One real coin, check-in by check-in"),
    el("p", { class: "sectionlede" }, "One coin is not the answer: the study compares many coins with similar ones that did not trend. This is just what we record for each coin, in dollars."),
    el("div", { class: "journey" },
      el("div", { class: "journey-layout" },
        el("p", { class: "story-name" }, pick.name),
        el("p", { class: "journey-line" }, m.journey(pick)),
        bars(pick),
        note("Picked by a fixed rule (a counted coin with the most check-ins done so far), not for what happened to it."),
        el("p", {}, inLink(`#pool/${pick.address}`, "Open this coin", "right")))));
  const answer = el("section", { class: "block answer-band" },
    el("h2", {}, "The study so far"),
    el("p", { class: "sectionlede" }, "These numbers come straight from our database each time the page loads. On 15 Dec we count every coin once and publish the first results: how many trending coins lost 80% or more of their money within three days, next to similar coins that did not trend."),
    progressEl(all),
    ...(m.countMissed(Date.now(), data.result)
      ? [seal(m.PENDING_SEAL, "clock"), el("p", { class: "sectionlede" }, m.PENDING_WHY)]
      : [countdownEl(), seal(m.SEAL_BOARD, "clock"), el("p", { class: "sectionlede" }, m.WHY_WAIT)]),
    h2("After 15 Dec: answers every day"),
    rollingEl(),
    el("div", { class: "actions" }, btn("#answer", "See the answer page"),
      ...(Date.now() >= m.COUNT_ENDS ? [] : [calendarLink()])));
  const last = el("section", { class: "block final" },
    el("h2", {}, "Ready to see the track record?"),
    el("p", { class: "sectionlede" }, "Every coin we follow, newest first, with its money at the start and at the latest check."),
    el("div", { class: "actions" }, btn("#tracker", "Open tracker")));
  return [hero, cards, journey, answer, last].filter(Boolean);
}

// ---- Tracker ----

let filter = "all"; // "all" or "counted"
let page = 1;
const PAGE_SIZE = 20;

function trackerView() {
  const head = [
    h1("Coins we’re tracking"),
    p("Every young Solana coin that joined CoinGecko’s trending list, newest first, with the money inside it at the start and at its latest check-in, in dollars."),
  ];
  if (data.board === undefined) return [...head, el("p", { class: "loading" }, "Loading coins."), frameWith({ "aria-busy": "true" }, "Loading coins", ...skeletonRows())];
  if (data.board === null) return [...head, ...failed("the coin list")];
  const all = views();
  if (!all.length) return [...head, frame("No coins yet", el("tr", {}, el("td", { colspan: COLUMNS.length, class: "empty" },
    el("h2", {}, "No coin is being followed yet"),
    p(`A coin appears here after it joins the trending list and its first reading works. We started watching on ${m.utc(m.COLLECTION_START)}.`),
    btn("#method", "Read how it works", "secondary"))))];

  const search = el("input", { id: "find", type: "search", placeholder: "Coin name or pool address", autocomplete: "off", spellcheck: "false" });
  search.value = query;
  const label = el("label", { class: "search-label", for: "find" }, "Search ", el("kbd", {}, "/"));
  const countedN = all.filter((v) => !v.outside).length;
  const chips = [["all", `All (${all.length})`], ["counted", `Counted (${countedN})`]].map(([key, text]) => {
    const b = el("button", { type: "button", class: "chip", "aria-pressed": String(filter === key) }, text);
    b.addEventListener("click", () => { filter = key; page = 1; for (const c of chips) c.setAttribute("aria-pressed", String(c === b)); draw(); });
    return b;
  });
  const results = el("div", { "aria-live": "polite" });
  const clear = () => { query = ""; search.value = ""; filter = "all"; page = 1; for (const c of chips) c.setAttribute("aria-pressed", String(c === chips[0])); draw(); search.focus(); };

  const draw = () => {
    const pool = filter === "counted" ? all.filter((v) => !v.outside) : all;
    const found = m.search(pool, query);
    if (found.notInStudy) { results.replaceChildren(...notInStudy(found.notInStudy)); return; }
    if (!found.rows.length) {
      const reset = el("button", { type: "button" }, "Clear search and filter");
      reset.addEventListener("click", clear);
      results.replaceChildren(frame("No matching coins", el("tr", {}, el("td", { colspan: COLUMNS.length, class: "empty" },
        el("h2", {}, "No coin we follow matches"),
        p("Paste the full pool address to check whether we follow it, or clear the search to see every coin."),
        reset))));
      return;
    }
    const pages = Math.max(1, Math.ceil(found.rows.length / PAGE_SIZE));
    page = Math.min(Math.max(1, page), pages);
    const shown = found.rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const step = (text, to, enabled) => {
      const b = el("button", { type: "button", class: "pager-btn" }, text);
      if (!enabled) b.setAttribute("disabled", "");
      b.addEventListener("click", () => { page = to; draw(); results.querySelector("table")?.scrollIntoView({ block: "start" }); });
      return b;
    };
    const first = (page - 1) * PAGE_SIZE + 1;
    results.replaceChildren(
      el("p", { class: "legend" }, "Check-in dots, in order start, 1h, 6h, 24h, 48h, 72h: ", dot("read"), " done ", dot("not yet due"), " not yet ", dot("missed (request failed)"), " missed."),
      frame(`Coins we follow, newest first, ${found.rows.length} in all`, ...shown.map(caseRow)),
      el("nav", { class: "pager", "aria-label": "Pages of coins" },
        el("span", { class: "meta" }, `${first}–${first + shown.length - 1} of ${found.rows.length} ${found.rows.length === 1 ? "coin" : "coins"} · newest first`),
        el("span", { class: "pager-steps" }, step("Previous", page - 1, page > 1), el("span", { class: "meta" }, `Page ${page} of ${pages}`), step("Next", page + 1, page < pages))));
  };
  search.addEventListener("input", () => { query = search.value; page = 1; draw(); });
  draw();
  return [...head,
    el("div", { class: "tools" },
      el("div", { class: "searchbox" }, label, search),
      el("div", { class: "chips", role: "group", "aria-label": "Which coins to show" }, el("span", { class: "chips-label" }, "Show"), ...chips)),
    results, glossary()];
}

// ---- Coin page ----

function shareButton() {
  const button = el("button", { type: "button" }, "Share this coin");
  button.addEventListener("click", async () => {
    try {
      if (navigator.share) await navigator.share({ title: document.title, url: location.href });
      else { await navigator.clipboard.writeText(location.href); button.textContent = "Link copied"; }
    } catch (e) {
      if (e.name !== "AbortError") button.textContent = "Could not share: copy the address bar";
    }
  });
  return button;
}

// A coin's own links, read once per coin from GeckoTerminal's public pool info.
// Undefined while loading, null if it could not be read, else a list (maybe empty).
const social = new Map();

function socialBlock(address) {
  const box = el("div", { id: "social", class: "links", "aria-live": "polite" });
  const fill = () => {
    const got = social.get(address);
    let kids;
    if (got === undefined) kids = [loading("Loading the coin’s links.")];
    else if (got === null) kids = [p("Could not load this coin’s links just now. GeckoTerminal’s page above lists them too.")];
    else if (!got.length) kids = [p("This coin lists no website or social accounts on GeckoTerminal.")];
    else kids = got.map((l) => outLink(l.href, `${l.kind}: ${l.text}`));
    box.replaceChildren(...kids);
  };
  fill();
  if (!social.has(address)) {
    social.set(address, undefined);
    const url = m.socialUrl(address);
    (url ? fetch(url, { headers: { Accept: "application/json" } }).then((r) => (r.ok ? r.json() : null)) : Promise.resolve(null))
      .then((json) => social.set(address, json ? m.socialLinks(json) : null))
      .catch(() => social.set(address, null))
      .finally(() => { const live = document.getElementById("social"); if (live === box) fill(); });
  }
  return box;
}

// "Checked on Solana": read once per coin per visit, straight from a public Solana node.
// Undefined while loading, else the result of sol.checkOnSolana (which never throws).
const chain = new Map();

function solanaBlock(address) {
  const box = el("div", { id: "solana", class: "chain", "aria-live": "polite" });
  const fill = () => {
    const got = chain.get(address);
    let kids;
    if (got === undefined) kids = [loading("Reading this coin on Solana.")];
    else if (got.failed) kids = [p("Could not find which coin this pool trades just now, so Solana was not asked. Try again in a minute.")];
    else {
      const rows = sol.lines(got);
      kids = [
        el("dl", { class: "ledger" }, ...rows.map((r) => el("div", r.warn ? { class: "warn" } : {}, el("dt", {}, r.label), el("dd", {}, r.value)))),
        note(`Read live from a public Solana node at ${sol.readAt(got.at)}, in your browser. No wallet and no fee. These are facts, not advice: a “yes” is a warning sign, not proof of a scam.`),
      ];
    }
    box.replaceChildren(...kids);
  };
  fill();
  if (!chain.has(address)) {
    chain.set(address, undefined);
    sol.checkOnSolana(address)
      .then((got) => chain.set(address, got))
      .catch(() => chain.set(address, { failed: true }))
      .finally(() => { const live = document.getElementById("solana"); if (live === box) fill(); });
  }
  return box;
}

// Rolling rules v1, item 7: a coin's result once its 72 hours are over; before then, time left.
function coinResultEls(v) {
  const r = m.coinResult(data.coins, v.address);
  if (r) return [el("p", { class: "result-line" }, el("strong", {}, r.words)),
    note(`Started with ${r.start}; at 72h ${r.end}. Computed by our fixed rules, not a verdict on the coin.`)];
  return [seal(m.SEAL_POOL), note(m.resultClock(v.t0, Date.now(), v.window))];
}
function lookalikeEls(v) {
  const r = m.coinResult(data.coins, v.address);
  if (!r || !r.lookalikes.length) return [];
  return [list("ul", r.lookalikes.map((l) => el("span", {}, el("a", { class: "tap", href: m.links(l.address)?.gecko ?? "#", rel: "noopener noreferrer" }, `${l.address.slice(0, 4)}…${l.address.slice(-4)}`),
    `: ${l.words}. Start ${l.start}; at 72h ${l.end}.`)))];
}

function poolView(address) {
  if (!address) return [h1("Not a coin address"), p("The link does not contain a Solana pool address.")];
  if (data.board === undefined) return [h1("Coin"), loading("Loading.")];
  if (data.board === null) return [h1("Coin"), ...failed("the coin list")];
  const v = views().find((x) => x.address === address);
  if (!v) return [h1("Not tracked"), ...notInStudy(address)];
  return [
    h1(v.name, "pool-name"),
    el("div", { class: "badges" }, ...badges(v.badges), el("span", { class: "meta" }, [v.progress, v.next].filter(Boolean).join(" · "))),
    el("p", { class: "journey-line" }, m.journey(v)),
    ...coinResultEls(v),
    h2("Money inside this coin"),
    bars(v),
    note("Dollars, as CoinGecko reports them. One bar per check-in; nothing joins them."),
    h2("Comparison coins"),
    ...lookalikeEls(v),
    p(v.lookalikes
      ? `${v.lookalikes} similar ${v.lookalikes === 1 ? "coin" : "coins"} that did not trend ${v.lookalikes === 1 ? "was" : "were"} picked for this one (up to three), at the moment it joined.${m.coinResult(data.coins, v.address) ? "" : " Their names and readings are published with this coin’s result."}`
      : "No comparison coins are recorded for this coin."),
    h2("When it joined the list"),
    ledger([
      ["Joined", v.entered],
      ["Traded on", exchange(v.dex)],
      ["Place on the trending list", v.rank],
      ["Pool created", v.created],
      ["Age then", v.age],
      ["Money inside then", v.entry],
      ["This pool’s share of the coin’s money", v.share],
      ["Counted toward the answer", v.outside ? "No: shown, not counted" : "Yes"],
    ]),
    el("p", { class: "address" }, v.address),
    copyButton("Copy address", v.address),
    sourceLinks(v.address),
    h2("Checked on Solana"),
    note("Read straight from the Solana blockchain, not through CoinGecko. Shown for you; it is not part of the study’s count."),
    solanaBlock(v.address),
    h2("This coin’s own links"),
    note("As the coin lists them on GeckoTerminal. We have not checked these sites or accounts, and listing them is not advice."),
    socialBlock(v.address),
    shareButton(),
    glossary(),
  ];
}

// ---- Finding ----

function counts() {
  if (data.board === undefined) return loading("Loading counts.");
  if (data.board === null) return p("Could not read the coin list, so no counts are shown.");
  if (!data.board.length) return p("No coin is being followed yet.");
  const c = m.followCounts(views());
  return el("div", {},
    ledger([
      ["Coins we follow", String(c.pools)],
      ["of them shown, not counted", String(c.outside)],
      ["Comparison coins picked", String(c.lookalikes)],
      ["Check-ins done (trending coins)", String(c.read)],
      ["Check-ins missed (trending coins)", String(c.missed)],
    ]),
    note("Counts only. The start reading counts as a check-in."));
}

function beforeResult() {
  return [
    h1("First results: 15 December"),
    p("On 15 Dec we count every coin we followed, once, and publish the first results. Until then, here is where the study stands, live."),
    progressEl(Array.isArray(data.board) ? views() : null),
    seal(m.SEAL_BOARD, "clock"),
    countdownEl(),
    p(m.WHY_WAIT),
    el("div", { class: "actions" }, calendarLink()),
    ...(data.result === null ? failed("whether the answer is out") : []),
    h2("What we will publish"),
    list("ul", [
      "The share of trending coins that lost most of their money (80% or more) within 72 hours.",
      "The same share for similar coins that did not trend.",
      "The difference between the two, with a margin of error and the number of comparisons it rests on.",
      "A line you can cite, and a spreadsheet of our summary numbers.",
    ]),
    note("If the final count fails, we will say the answer is still pending."),
    h2("What we are following"),
    counts(),
    h2("After 15 Dec: answers every day"),
    rollingEl(),
    p("The coins above are still counted once, on 15 Dec, exactly as the rules of 8 Dec say. The second window never mixes with them."),
    p(inLink("#method", "Read how we measure it", "right")),
    h2("Timeline (UTC)"),
    ledger([
      ["8 Dec 19:30", "we started watching"],
      ["11 Dec 23:59", "last day a coin can join"],
      ["14 Dec 23:59", "last 72-hour check-ins"],
      ["15 Dec", "one-time final count, 01:15–06:00"],
    ]),
    glossary(),
  ];
}

function afterResult(row) {
  const r = m.resultView(row);
  return [
    h1("Did young coins lose their money more often after trending?"),
    note(`Counted ${r.scored} · ${r.label}`),
    p(el("strong", {}, r.verdict)),
    h2("Share that lost most of their money (80% or more) within 72 hours"),
    p("Trending coins"),
    el("p", { class: "big" }, r.trending),
    p("Comparison coins that did not trend"),
    el("p", { class: "big" }, r.control),
    ledger([
      ["Difference", r.difference],
      ["Margin of error (95%)", r.range],
      ["Comparisons made", r.sets],
    ]),
    h2("What this does and does not say"),
    list("ul", [
      "It covers coins up to 48 hours old when they joined, whose pool was created after we started watching, that held at least 80% of the coin’s money in this pool, and that entered the top 40 by 11 Dec 2026.",
      "“Lost most of its money” means the pool and the coin’s total money across all its pools both fell that far at the same check-in. It does not tell a scam from a price crash.",
      "Each trending coin counts once; its comparison coins share one coin’s weight between them.",
      "One short window, not repeated. It shows what happened, not why.",
      "The share of coins with unknown results is not shown on this page.",
    ]),
    h2("After 15 Dec: answers every day"),
    rollingEl(),
    h2("Cite this"),
    el("p", { class: "cite" }, r.citation),
    copyButton("Copy citation", `${r.citation} ${location.origin}${location.pathname}#finding`),
    h2("Download"),
    el("a", { class: "button", download: "trending-autopsy-summary.csv", href: `data:text/csv;charset=utf-8,${encodeURIComponent(r.csv)}` }, "Summary (CSV)"),
    note("Our summary numbers only. CoinGecko’s raw data is not shared."),
    p(inLink("#method", "How we measure it", "right")),
    glossary(),
  ];
}

function pendingResult() {
  return [
    h1("First results: pending"),
    seal(m.PENDING_SEAL, "clock"),
    p(m.PENDING_WHY),
    p("No outcome of these coins has been counted or shown, by us or by anyone."),
    h2("What we are following"),
    progressEl(Array.isArray(data.board) ? views() : null),
    counts(),
    h2("After 15 Dec: answers every day"),
    rollingEl(),
    p(inLink("#method", "Read how we measure it", "right")),
    h2("Timeline (UTC)"),
    ledger([
      ["8 Dec 19:30", "we started watching"],
      ["11 Dec 23:59", "last day a coin can join"],
      ["14 Dec 23:59", "last 72-hour check-ins"],
      ["15 Dec 01:15–06:00", "one-time count window; the count did not run"],
      ["15 Dec 01:15", "second window opens"],
    ]),
    glossary(),
  ];
}

function findingView() {
  if (data.result === undefined) return [h1("Answer"), loading("Loading.")];
  if (data.result?.length) return afterResult(data.result[0]);
  return m.countMissed(Date.now(), data.result) ? pendingResult() : beforeResult();
}

// ---- Method ----

function methodView() {
  const step = (title, body) => el("span", {}, el("strong", {}, `${title}. `), body);
  const status = (name, meaning) => el("div", {}, el("div", { class: "badges" }, ...badges([name])), p(meaning));
  return [
    h1("How we measure it, in five steps"),
    p("We wrote the rules down before any data came in, so the answer cannot be bent to fit a story."),
    list("ol", [
      step("Watch the list", "Every 15 minutes we read CoinGecko’s Solana trending lists. A coin joins when it is first seen in the top 40 of the 24-hour list."),
      step("Pick the young ones", `The coin must be up to 48 hours old, with usable readings. Coins paired with SOL, a stablecoin or a staked coin are left out, as are brand-new launches that have not finished their first sale phase. The counted group is coins whose pool was created after we started watching (${m.utc(m.COLLECTION_START)}) and that hold at least 80% of the coin’s money in this pool.`),
      step("Find comparison coins", "At that moment we pick up to three coins on the same exchange, in the same age and size band, that have not been on the trending lists. A fixed formula makes the pick, not a person."),
      step("Check back five times", "We look at every followed coin and comparison coin 1, 6, 24, 48 and 72 hours after the start."),
      step("Count once", "A coin counts as having lost most of its money if, at the same check-in, both the pool’s money and the coin’s total across all its pools are at 20% or less of the starting reading. This is counted in one run on 15 Dec."),
    ]),
    p("A claim either way needs at least 100 comparisons and a margin of error that excludes zero. Otherwise the result is labelled “too early to say” or “no clear difference”."),
    h2("From 15 Dec: rolling answers"),
    p("A second window opens on 15 Dec at 01:15 UTC. Each coin’s result, with its comparison coins, is published when its 72 hours end. A scoreboard is written every day. A firm yes or no needs 148 comparisons, worked out from a power calculation, and is checked only at 74, 111 and 148, with a stricter margin at the early checks so daily looking cannot produce a false alarm."),
    h2("Until the final count"),
    p("No coin is given a result and no comparison is computed. You see raw dollar readings for trending coins, and only the number of comparison coins. A reader can still work out one coin’s own change from its readings."),
    h2("What the labels mean"),
    status("Watching", "At least one check-in is not yet due."),
    status("Missed check-in", "A check-in request did not work within 60 minutes of its due time. It is never taken later."),
    status("Shown, not counted", "Followed and shown, but not in the main count: its pool was created before we started watching, or it held less than 80% of the coin’s money in this pool at the start."),
    status("Not tracked", "A searched address that we have no record of."),
    p("A check-in with “no figure” was answered, but with no usable dollar value."),
    h2("Honest limits"),
    list("ul", [
      "Not proof of cause. The trending list mixes real attention with CoinGecko’s own screening, and matching cannot remove that.",
      "A coin’s money in dollars falls when its price falls, even if nobody takes anything out.",
      "How CoinGecko works out pool money on PumpSwap and Meteora DAMM v2 is unverified.",
      "One window of a few days, not repeated, and no check of how the groups moved before they joined.",
      "A short window means fewer coins; there may be too few for any claim.",
    ]),
    h2("Record (UTC)"),
    ledger([
      ["Rules first committed", "1 Dec 2026 · 4fcfcb2"],
      ["Rules locked", "8 Dec 17:11 · c1b5109"],
      ["We started watching", "8 Dec 19:30:01"],
      ["Collector code", "7f2d773"],
    ]),
    note("One bug fix to the collector came after the rules were locked and before we started watching; it changed no threshold, group or definition."),
    p(outLink(`${REPO}/blob/main/docs/METHODOLOGY.md`, "Full method and change log")),
    p(outLink(`${REPO}/blob/main/docs/METHODOLOGY_AMENDMENT_2026-12-07.md`, "Rule change of 7 Dec, which wins where they differ")),
    p(outLink(`${REPO}/blob/main/docs/METHODOLOGY_AMENDMENT_2026-12-12_ROLLING.md`, "Rolling rules of 12 Dec, for window 2 onward")),
    glossary(),
  ];
}

// ---- Shell ----

let trail = [location.hash || "#home"];

function backBar(view) {
  const fallback = m.backFallback(view);
  if (!fallback) return null;
  const back = el("a", { class: "tap backlink", href: fallback }, icon("left", "mark lead"), "Back");
  back.addEventListener("click", (event) => {
    if (trail.length > 1) {
      event.preventDefault();
      location.hash = trail[trail.length - 2];
    }
  });
  const links = view === "pool"
    ? [el("span", { class: "sep", "aria-hidden": "true" }, "·"), inLink("#tracker", "All coins"),
      el("span", { class: "sep", "aria-hidden": "true" }, "·"), inLink("#home", "Home")]
    : [el("span", { class: "sep", "aria-hidden": "true" }, "·"), inLink("#home", "Home")];
  return el("nav", { class: "backbar", "aria-label": "Back and home" }, back, ...links);
}

const TITLES = { home: "Trending Autopsy: what happens to Solana coins after they trend", board: "Tracker", pool: "Coin", finding: "Answer", method: "How it works" };

function render() {
  const route = m.parseRoute(location.hash);
  const build = { home: homeView, board: trackerView, pool: () => poolView(route.address), finding: findingView, method: methodView };
  $("main").dataset.view = route.view;
  const content = el("div", { class: "view-content" }, ...[backBar(route.view), ...build[route.view]()].filter(Boolean));
  $("main").replaceChildren(content);
  document.title = route.view === "home" ? TITLES.home : `${TITLES[route.view]} · Trending Autopsy`;
  const here = route.view === "pool" ? "board" : route.view;
  for (const a of document.querySelectorAll("[data-view]")) {
    if (a.dataset.view === here) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}

function header() {
  const theme = getComputedStyle(document.documentElement).getPropertyValue("--color-canvas").trim();
  document.querySelector('meta[name="theme-color"]').setAttribute("content", theme);
  const row = data.status?.[0];
  const stamp = row ? `Last updated ${m.utc(row.last_run_at)}` : "";
  if ($("stamp").textContent !== stamp) $("stamp").textContent = stamp;
  let line = { live: false, text: "" };
  if (data.status === null) line = { live: false, text: "○ NOT LIVE · could not check the collector" };
  else if (data.status) line = m.liveLine(row ?? null, Array.isArray(data.board) ? views() : null, Date.now());
  // The round mark is colour-coded but the words LIVE / NOT LIVE and its fill carry the meaning.
  if ($("live").textContent !== line.text) {
    $("live").replaceChildren(...(line.text ? [el("span", { class: "mark", "aria-hidden": "true" }), line.text.slice(2)] : []));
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

const snapshot = () => JSON.stringify([data.board, data.result, data.coins, data.scoreboard].map((d) => (d === undefined ? "loading" : d)));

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
    one("coins", () => read(coinsUrl(SUPABASE_URL))),
    one("scoreboard", () => read(scoreboardUrl(SUPABASE_URL))),
  ]);
  header();
  // Do not redraw under someone who is typing.
  if (before !== snapshot() && document.activeElement?.id !== "find") render();
}

// "/" jumps to the coin search, as on most lists, unless the reader is already typing.
addEventListener("keydown", (event) => {
  if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
  const t = event.target;
  if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  const find = document.getElementById("find");
  if (!find) return;
  event.preventDefault();
  find.focus();
});

addEventListener("hashchange", () => {
  trail = m.nextTrail(trail, location.hash);
  render();
  scrollTo(0, 0);
  $("main").focus({ preventScroll: true });
});
// The footer's "Follow on X" link shows only once config.js names the account.
if (/^https:\/\/x\.com\/[A-Za-z0-9_]{1,15}$/.test(X_URL)) {
  $("xlink").setAttribute("href", X_URL);
  $("xfollow").hidden = false;
}
render();
load();
setInterval(load, REFRESH_MS);
setInterval(header, 30 * 1000); // "next check in N min" moves between loads
setInterval(() => tickCountdowns(), 1000);
