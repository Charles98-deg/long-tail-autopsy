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
const h2 = (text, id) => el("h2", id ? { id, tabindex: "-1" } : {}, text);
const list = (tag, items) => el(tag, {}, ...items.map((i) => el("li", {}, i)));
const ledger = (pairs) =>
  el("dl", { class: "ledger" }, ...pairs.map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v))));
const outLink = (href, text) => el("a", { class: "tap", href, rel: "noopener noreferrer" }, text);
const inLink = (href, text) => el("a", { class: "tap", href }, text);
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
  return [p(`Could not read ${what}. The fault is in the connection or on our side; it does not mean there is no data.`), retry];
}

const views = () => {
  const numbers = m.caseNumbers(data.board);
  return data.board.map((r) => ({ ...m.poolView(r, Date.now()), no: numbers.get(r.pool_address) }));
};

// The lock badge, once per screen: static text, never driven by a reading. The date stays on one line.
function seal(text) {
  const i = text.indexOf(" until ");
  return el("p", { class: "lock" }, icon("lock"), el("span", {}, ...(i < 0 ? [text] : [text.slice(0, i + 7), el("b", {}, text.slice(i + 7))])));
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
};
function icon(name) {
  const s = svgEl("svg", { class: "icon", viewBox: "0 0 24 24", width: 24, height: 24, "aria-hidden": "true", focusable: "false" });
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

// ---- Board (home) ----

const dateLabel = (v) => `${v.dex} · ${v.rank} on the trending list · ${v.outside ? "Shown, not counted" : "Counted"}`;

function caseRow(v) {
  const comparison = `${v.lookalikes} comparison ${v.lookalikes === 1 ? "coin" : "coins"}`;
  return el("li", {}, el("a", { class: "case", href: `#pool/${v.address}` },
    el("span", { class: "case-head" },
      el("span", { class: "name", title: v.name }, v.name),
      el("span", { class: "liq" }, v.entry)),
    el("span", { class: "sub" }, dateLabel(v)),
    el("span", { class: "dotline" }, dots(v), el("span", { class: "count" }, `${v.read} of ${v.checks.length} check-ins done · ${comparison}`))));
}

function sourceLinks(address) {
  const l = m.links(address);
  return l && el("div", {}, p(outLink(l.gecko, "See the live chart on GeckoTerminal ↗")), p(outLink(l.solscan, "Check it on Solscan, the public Solana record ↗")));
}

const notInStudy = (address) => [
  el("div", { class: "badges" }, ...badges(["Not tracked"])),
  p("We have no record of this address among the coins we follow. That says nothing about the coin itself."),
  el("p", { class: "address" }, address),
  sourceLinks(address),
].filter(Boolean);

const STEPS = [
  ["watch", "Watch the trending list", "Every 15 minutes we check CoinGecko’s list of Solana coins that are suddenly popular."],
  ["compare", "Find similar coins that did not trend", "For each popular coin we pick up to three like it, as a fair comparison."],
  ["clock", "Check the money again", "We look at how much money is inside each coin after 1, 6, 24, 48 and 72 hours."],
];
const howItWorks = () => [
  h2("How it works"),
  el("ol", { class: "steps" }, ...STEPS.map(([name, title, body]) =>
    el("li", {}, el("span", { class: "step-icon" }, icon(name)), el("span", {}, el("strong", {}, title), body)))),
];

const readingsGrid = (v) => el("dl", { class: "readings" }, ...v.checks.map((c) =>
  el("div", {}, el("dt", {}, c.label), el("dd", { class: c.state === "read" ? "" : "dim" }, c.state === "read" ? c.text : (STATE_WORD[c.state] ?? c.state)))));

function story(all) {
  const v = m.storyPick(all);
  if (!v) return null;
  return el("section", { class: "story" },
    h2("What we record for each coin"),
    p("One coin is not the answer: the study compares many coins with similar ones that did not trend. When the money inside a coin shrinks, people holding it find it harder to sell. Here is one real coin we are watching:"),
    el("p", { class: "story-name" }, v.name),
    chart(v),
    readingsGrid(v),
    note("This coin was picked by a fixed rule (a counted coin with the most check-ins done so far), not for what happened to it. Dollar readings only, as CoinGecko reports them. The final answer stays locked until 15 Dec."),
    p(inLink(`#pool/${v.address}`, "Open this coin →")));
}

function ctaButton() {
  const b = el("button", { type: "button", class: "cta" }, "See all coins we’re tracking");
  b.addEventListener("click", () => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = $("coins");
    target?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    target?.focus({ preventScroll: true });
  });
  return b;
}

function boardView() {
  const hero = [
    h1("When a Solana coin goes viral, does its money disappear?"),
    p("We follow every young Solana coin that gets popular on CoinGecko for three days and compare it with similar coins that did not. The answer is counted once, on 15 Dec."),
  ];
  if (!data.result?.length) hero.push(seal(m.SEAL_BOARD));
  // The same button sits here so the first screen shows what to tap, and again after the example coin.
  if (data.board?.length) hero.push(el("div", { class: "cta-wrap hero-cta" }, ctaButton()));
  hero.push(el("p", { class: "trust" }, inLink("#method", "How we measure it →")));
  const head = [el("section", { class: "hero" }, ...hero)];
  if (data.board === undefined) return [...head, ...howItWorks(), p("Loading coins.")];
  if (data.board === null) return [...head, ...howItWorks(), ...failed("the coin list")];
  const all = views();
  if (!all.length) {
    return [...head, ...howItWorks(), p(`No coin is being followed yet. We started watching on ${m.utc(m.COLLECTION_START)}; a coin appears here after it joins the trending list and its first reading works.`)];
  }
  const input = el("input", { id: "find", type: "search", placeholder: "Search by coin name or address", "aria-label": "Search the coins we follow, by name or address", autocomplete: "off", spellcheck: "false" });
  input.value = query;
  const results = el("div", { "aria-live": "polite" });
  const draw = () => {
    const found = m.search(all, query);
    if (found.notInStudy) results.replaceChildren(...notInStudy(found.notInStudy));
    else if (!found.rows.length) results.replaceChildren(p("No coin we follow matches. Paste the full pool address to check whether we follow it."));
    else results.replaceChildren(
      el("p", { class: "legend" },
        dot("read"), " done  ", dot("not yet due"), " not yet  ", dot("missed (request failed)"), " missed. ",
        `${found.rows.length} ${found.rows.length === 1 ? "coin" : "coins"}, newest first. Dots: start, 1h, 6h, 24h, 48h, 72h. Dollar figure: money inside the coin when it joined the list.`),
      el("ul", { class: "cases" }, ...found.rows.map(caseRow)));
  };
  input.addEventListener("input", () => { query = input.value; draw(); });
  draw();
  return [...head, ...howItWorks(), story(all), el("div", { class: "cta-wrap" }, ctaButton()),
    h2("Coins we’re tracking", "coins"), el("div", { class: "find" }, input), results, glossary()].filter(Boolean);
}

// ---- Pool ----

// Dots on a dollar scale starting at $0. No threshold line, no percentages.
function chart(v) {
  const svg = svgEl;
  const top = v.dots.reduce((a, b) => (b.value > a.value ? b : a));
  const x = (slot) => 24 + slot * 54;
  const root = svg("svg", { class: "chart", viewBox: "0 0 320 170", role: "img",
    "aria-label": `Money inside the coin at each check-in, in dollars: ${v.dots.map((d) => `${v.checks[d.slot].label} ${d.text}`).join(", ")}.` });
  root.append(svg("line", { x1: 0, x2: 320, y1: 140, y2: 140 }),
    svg("text", { x: 0, y: 16 }, `top of the scale: ${top.text}`),
    svg("text", { x: 0, y: 136 }, "$0"));
  for (const d of v.dots) root.append(svg("circle", { cx: x(d.slot), cy: 140 - (d.value / top.value) * 110, r: 5 }));
  v.checks.forEach((c, i) => root.append(svg("text", { x: x(i), y: 160, "text-anchor": "middle" }, c.label === "Start" ? "start" : c.label)));
  return root;
}

function shareButton() {
  const button = el("button", { type: "button" }, "Share this coin");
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
  const back = p(inLink("#board", "← All coins"));
  if (!address) return [back, h1("Not a coin address"), p("The link does not contain a Solana pool address.")];
  if (data.board === undefined) return [back, h1("Coin"), p("Loading.")];
  if (data.board === null) return [back, h1("Coin"), ...failed("the coin list")];
  const v = views().find((x) => x.address === address);
  if (!v) return [back, h1("Not tracked"), ...notInStudy(address)];
  return [
    back,
    el("div", { class: "badges" }, ...badges(v.badges), el("span", { class: "meta" }, [v.progress, v.next].filter(Boolean).join(" · "))),
    h1(v.name, "pool-name"),
    seal(m.SEAL_POOL),
    el("p", { class: "address" }, v.address),
    copyButton("Copy address", v.address),
    p(`This coin joined CoinGecko’s trending list when it was ${v.age} old. We look at how much money is inside it at the start, then 1, 6, 24, 48 and 72 hours later.`),
    h2("Money inside this coin"),
    v.dots.length ? chart(v) : p("No dollar reading to draw."),
    note("Dots are real readings only. No line is drawn between check-ins."),
    h2("Check-ins"),
    el("dl", { class: "ledger" }, ...v.checks.map((c) => el("div", {}, el("dt", {}, dot(c.state), c.label), el("dd", {}, c.text)))),
    h2("Comparison coins that did not trend"),
    p(v.lookalikes
      ? `Comparison coins picked for this one: ${v.lookalikes} (up to three). Their names and readings are published after the final count on 15 Dec.`
      : "No comparison coins are recorded for this coin."),
    h2("When it joined the list"),
    ledger([
      ["Joined", v.entered],
      ["Traded on", v.dex],
      ["Place on the trending list", v.rank],
      ["Age then", v.age],
      ["Money inside then", v.entry],
      ["This pool’s share of the coin’s money", v.share],
      ["Counted toward the answer", v.outside ? "No: shown, not counted" : "Yes"],
    ]),
    sourceLinks(v.address),
    shareButton(),
    glossary(),
  ];
}

// ---- Finding ----

function counts() {
  if (data.board === undefined) return p("Loading counts.");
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
    h1("When a young Solana coin starts trending, is it more likely to lose its money?"),
    seal(m.SEAL_BOARD),
    ...(data.result === null
      ? failed("whether the answer is out")
      : [p("The answer is due on 15 Dec 2026. If the final count fails, we will say it is still pending.")]),
    h2("What we are following"),
    counts(),
    h2("Why there is no running score"),
    p("A score that moves every hour tempts people to stop the moment it looks good. We fixed the rules before any data came in, and the answer is counted once."),
    p(inLink("#method", "Read how we measure it →")),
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
    h2("Cite this"),
    el("p", { class: "cite" }, r.citation),
    copyButton("Copy citation", `${r.citation} ${location.origin}${location.pathname}#finding`),
    h2("Download"),
    el("a", { class: "button", download: "trending-autopsy-summary.csv", href: `data:text/csv;charset=utf-8,${encodeURIComponent(r.csv)}` }, "Summary (CSV)"),
    note("Our summary numbers only. CoinGecko’s raw data is not shared."),
    p(inLink("#method", "How we measure it →")),
    glossary(),
  ];
}

function findingView() {
  if (data.result === undefined) return [h1("Answer"), p("Loading.")];
  return data.result?.length ? afterResult(data.result[0]) : beforeResult();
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
    p(outLink(`${REPO}/blob/main/docs/METHODOLOGY.md`, "Full method and change log ↗")),
    p(outLink(`${REPO}/blob/main/docs/METHODOLOGY_AMENDMENT_2026-12-07.md`, "Rule change of 7 Dec, which wins where they differ ↗")),
    glossary(),
  ];
}

// ---- Shell ----

const TITLES = { board: "Coins", pool: "Coin", finding: "Answer", method: "How it works" };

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
