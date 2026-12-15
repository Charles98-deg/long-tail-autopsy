// Pure view-model: rows in, display strings out. No DOM, no network.
// Sealing (amendment item 6): nothing here compares a reading with the entry
// reading or one pool with another. Keep it that way.

const HOURS = [1, 6, 24, 48, 72];
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const COLLECTION_START = "2026-12-08T19:30:01Z";
const COLLECTION_END = Date.parse("2026-12-31T01:00:00Z");
// Window 2: rolling rules v1 (docs/METHODOLOGY_AMENDMENT_2026-12-12_ROLLING.md), never pooled with window 1.
export const W2_START = Date.parse("2026-12-15T01:15:00Z");
const STALE_MS = 30 * 60 * 1000;
const MIN_SETS = 100;

// Control, bidi and zero-width characters can disguise a name on screen.
export function cleanText(value, fallback) {
  const text = String(value ?? "")
    .replace(/[\t\n\r]+/g, " ")
    .replace(/[\u0000-\u001F\u007F-\u009F\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, "")
    .trim();
  const chars = Array.from(text);
  if (!chars.length) return fallback;
  return chars.length > 100 ? `${chars.slice(0, 100).join("")}…` : text;
}

const number = (v) => (v === null || v === undefined || v === "" ? NaN : Number(v));

export function money(value) {
  const n = number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n < 1 ? "under $1" : `$${Math.round(n).toLocaleString("en-US")}`;
}

export function age(seconds) {
  const s = number(seconds);
  if (!Number.isFinite(s) || s < 0) return "—";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ${m % 60}m` : `${Math.floor(h / 24)}d ${h % 24}h`;
}

export function utc(iso) {
  const d = new Date(iso ?? NaN);
  if (Number.isNaN(d.getTime())) return "—";
  const two = (n) => String(n).padStart(2, "0");
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())} UTC`;
}

export const isAddress = (a) => typeof a === "string" && BASE58.test(a);
export const shortAddr = (a) => `${a.slice(0, 4)}…${a.slice(-4)}`;
export const links = (a) => isAddress(a)
  ? { gecko: `https://www.geckoterminal.com/solana/pools/${a}`, solscan: `https://solscan.io/account/${a}` }
  : null;

export function poolView(row, now) {
  const t0 = Date.parse(row.t0);
  const checks = [{ label: "Start", state: "read", value: number(row.l0_usd) }];
  for (const h of HOURS)
    checks.push({ label: `${h}h`, state: row[`chk_${h}h_state`], value: number(row[`chk_${h}h_l_usd`]) });

  for (const c of checks) {
    const shown = c.state === "read" ? money(c.value) : null;
    c.text = c.state === "read" ? shown ?? "no figure" : String(c.state);
    c.value = shown === null ? null : c.value;
  }

  const read = checks.filter((c) => c.state === "read").length;
  const missed = checks.filter((c) => c.state === "missed (request failed)").length;
  const waiting = checks.findIndex((c) => c.state === "not yet due");
  const outside = row.group_label !== "Main group";

  let next = null;
  if (waiting > 0) {
    const label = checks[waiting].label;
    const left = t0 + HOURS[waiting - 1] * 3600000 - now;
    if (left > 0) {
      const mins = Math.ceil(left / 60000);
      next = `next check-in (${label}) in about ${mins < 60 ? `${mins} min` : `${Math.round(mins / 60)}h`}`;
    } else next = `${label} check-in due now`;
  }

  const w = number(row.w);
  return {
    address: String(row.pool_address),
    name: cleanText(row.pool_name, "Unnamed coin"),
    dex: cleanText(row.dex_id, "exchange not given"),
    rank: Number.isFinite(number(row.rank_at_entry)) ? `#${number(row.rank_at_entry)}` : "—",
    t0: row.t0,
    entered: utc(row.t0),
    age: age(row.age_at_t0_s),
    created: createdAt(row.t0, row.age_at_t0_s),
    entry: money(row.l0_usd) ?? "—",
    share: Number.isFinite(w) ? `${Math.round(w * 100)}%` : "—",
    outside,
    window: t0 >= W2_START ? 2 : 1,
    badges: [
      t0 >= W2_START && "Window 2",
      waiting > 0 && "Watching",
      missed > 0 && "Missed check-in",
      outside && "Shown, not counted",
    ].filter(Boolean),
    checks,
    read,
    missed,
    progress: `${read} of ${checks.length} check-ins done`,
    next,
    dots: checks.flatMap((c, slot) => (c.value === null ? [] : [{ slot, value: c.value, text: c.text }])),
    lookalikes: Math.min(3, Math.max(0, Math.trunc(number(row.control_count)) || 0)),
  };
}

export function search(views, query) {
  const q = String(query ?? "").trim();
  const low = q.toLowerCase();
  const rows = low
    ? views.filter((v) => v.name.toLowerCase().includes(low) || v.address.toLowerCase().includes(low))
    : views;
  return { rows, notInStudy: !rows.length && isAddress(q) ? q : null };
}

// Counts only. The entry reading counts as a check-in.
export function followCounts(views) {
  const sum = (f) => views.reduce((n, v) => n + f(v), 0);
  return {
    pools: views.length,
    outside: sum((v) => (v.outside ? 1 : 0)),
    lookalikes: sum((v) => v.lookalikes),
    read: sum((v) => v.read),
    missed: sum((v) => v.missed),
  };
}

// Pages: home (landing), board (the tracker), pool (one coin), finding (the answer), method (how it works).
const ALIASES = { tracker: "board", coins: "board", answer: "finding", how: "method", "how-it-works": "method" };
export function parseRoute(hash) {
  const path = String(hash ?? "").replace(/^#\/?/, "");
  const view = ALIASES[path] ?? path;
  if (view === "board" || view === "finding" || view === "method") return { view };
  if (path.startsWith("pool/")) {
    const address = path.slice(5);
    return { view: "pool", address: isAddress(address) ? address : null };
  }
  return { view: "home" };
}

// Internal destination for a page opened directly from a shared link.
export function backFallback(view) {
  if (view === "home") return null;
  return view === "pool" ? "#tracker" : "#home";
}

// Track this tab's in-site route trail so Back never follows the browser to an
// external referrer. A route already earlier in the trail steps back to it.
export function nextTrail(trail, hash, max = 50) {
  const route = hash || "#home";
  if (trail.length > 1 && trail[trail.length - 2] === route) return trail.slice(0, -1);
  if (trail[trail.length - 1] === route) return trail;
  return [...trail, route].slice(-max);
}

// The day the one answer is counted. The same moment the lock badge names.
export const ANSWER_AT = Date.parse("2026-12-15T01:15:00Z");
// End of the one scoring window (amendment of 7 Dec, item 4). After it, with no result row,
// the window-1 result is stated as pending; scripts/score.py refuses to run later.
export const COUNT_ENDS = Date.parse("2026-12-15T06:00:00Z");
export const countMissed = (now, rows) => now >= COUNT_ENDS && Array.isArray(rows) && rows.length === 0;
export const PENDING_SEAL = "Window 1 result: pending since 15 Dec 2026, 06:00 UTC";
export const PENDING_WHY = "The one-time count was due on 15 Dec between 01:15 and 06:00 UTC and did not run, because of a setup fault on our side: the scoring job had no access to our database. The rules we fixed before any data say that if this count fails, the result is stated as pending (amendment of 7 Dec, item 4). We will not count these coins later, because a count run after the fixed time would break those rules.";

export function countdown(now) {
  const left = ANSWER_AT - now;
  if (!(left > 0)) return { done: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  const s = Math.floor(left / 1000);
  return { done: false, days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 };
}

// Raw dollar readings only: the start and the latest check-in that has a figure. No difference is computed.
export function latestRead(v) {
  const later = v.dots.filter((d) => d.slot > 0);
  return later.length ? later[later.length - 1] : null;
}

export function journey(v) {
  const start = v.dots.find((d) => d.slot === 0);
  const last = latestRead(v);
  if (!start) return "We have no dollar figure for the start of this coin.";
  if (!last) return `Started with ${start.text}. No check-in after the start has a figure yet.`;
  return `Started with ${start.text}. At ${v.checks[last.slot].label}: ${last.text}.`;
}

// status: the heartbeat row, or null when there is no row yet.
export function banner(status, now) {
  if (!status) return "Our first scheduled check has not finished yet, so there is no update time to show.";
  const last = Date.parse(status.last_run_at);
  if (Number.isNaN(last)) return "Could not tell when the data was last updated.";
  const notes = [];
  if (now - last > STALE_MS) {
    notes.push(now > COLLECTION_END
      ? `Collection ended on 31 Dec 2026. Last update ${utc(status.last_run_at)}.`
      : `Data may be out of date: the last update was ${Math.floor((now - last) / 60000)} minutes ago (${utc(status.last_run_at)}).`);
  }
  if (status.last_status === "failed") notes.push("The last scheduled check failed.");
  if (status.last_status === "partial") notes.push("The last scheduled check only partly worked.");
  if (status.brake_stopped) notes.push("Our daily limit on CoinGecko requests has paused data collection.");
  return notes.length ? notes.join(" ") : null;
}

// ---- Board top: live line, seals, case numbers ----

// The example coin on the home page. Rule, fixed in advance and blind to outcomes: a coin that counts
// toward the answer, with the most check-ins done so far, earliest to join breaking ties. No reading is
// compared with another reading or with another coin.
export function storyPick(views) {
  const pool = views.filter((v) => !v.outside && v.dots.length > 0);
  const best = pool.reduce((a, b) => (!a || b.read > a.read || (b.read === a.read && b.no < a.no) ? b : a), null);
  return best;
}

const SLOT_MS = 15 * 60 * 1000; // the watcher runs on :00 :15 :30 :45
export const SEAL_BOARD = "Counted once, on 15 Dec 2026, 01:15 UTC";
export const SEAL_POOL = "No verdict on a single coin";

// A coin is being watched while at least one of its check-ins is still not yet due.
export const openCases = (views) => views.filter((v) => v.checks.some((c) => c.state === "not yet due")).length;

// Minutes to the next slot on the 15-minute grid, 1 to 15.
export const nextCheckMin = (now) => Math.ceil((Math.floor(now / SLOT_MS) * SLOT_MS + SLOT_MS - now) / 60000);

// Case numbers follow entry order, oldest = 1, so a search never renumbers a pool.
export function caseNumbers(rows) {
  const order = [...rows].sort((a, b) => Date.parse(a.t0) - Date.parse(b.t0) || String(a.pool_address).localeCompare(String(b.pool_address)));
  return new Map(order.map((r, i) => [r.pool_address, i + 1]));
}

// views: pool views, or null while the board is unknown. Shape and words differ
// between the live and not-live states, so colour is never the only signal.
export function liveLine(status, views, now) {
  if (now > COLLECTION_END) return { live: false, text: "○ CLOSED · collection ended 31 Dec 2026" };
  if (!status) return { live: false, text: "○ NOT LIVE · no update yet" };
  const last = Date.parse(status.last_run_at);
  if (Number.isNaN(last)) return { live: false, text: "○ NOT LIVE · update time unknown" };
  const bad = status.last_status === "failed" || status.brake_stopped;
  if (now - last > STALE_MS || bad) return { live: false, text: `○ NOT LIVE · last update ${utc(status.last_run_at)}` };
  const cases = views ? ` · watching ${openCases(views)} ${openCases(views) === 1 ? "coin" : "coins"}` : "";
  return { live: true, text: `● LIVE${cases} · next check in ${nextCheckMin(now)} min` };
}

const finite = (v) => Number.isFinite(number(v));
const percent = (v) => (finite(v) ? `${(number(v) * 100).toFixed(1)}%` : "not computed");
const signed = (v) => `${number(v) > 0 ? "+" : ""}${(number(v) * 100).toFixed(1)}`;
const quote = (v) => `"${String(v).replaceAll('"', '""')}"`;
// A leading = + - @ would be run as a formula by a spreadsheet.
const textCell = (v) => quote(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);

// Claim rule: amendment item 5. Only called with the row result_v returns.
export function resultView(r) {
  const sets = finite(r.matched_sets) ? number(r.matched_sets) : null;
  const hasRange = finite(r.ci_low) && finite(r.ci_high);
  let verdict;
  if (sets === null || sets < MIN_SETS)
    verdict = `Too early to say: fewer than ${MIN_SETS} comparisons, so no claim either way.`;
  else if (hasRange && number(r.ci_low) > 0)
    verdict = "In this window, trending coins lost most of their money (80% or more) more often than comparison coins.";
  else if (hasRange && number(r.ci_high) < 0)
    verdict = "In this window, trending coins lost most of their money (80% or more) less often than comparison coins.";
  else
    verdict = "No clear difference: the margin of error includes zero, so no claim either way.";

  const view = {
    label: cleanText(r.label, "cohort not named"),
    verdict,
    trending: percent(r.trending_share),
    control: percent(r.control_share),
    difference: finite(r.difference) ? `${signed(r.difference)} points` : "not computed",
    range: hasRange ? `${signed(r.ci_low)} to ${signed(r.ci_high)} points` : "not computed",
    sets: sets === null ? "not computed" : sets.toLocaleString("en-US"),
    scored: utc(r.scored_at),
    hash: cleanText(r.snapshot_sha256, "not given"),
  };
  view.citation = `Trending Autopsy (2026), ${view.label}. Share losing 80%+ of liquidity within 72h: trending ${view.trending}, lookalikes ${view.control}; difference ${view.difference} (95% range ${view.range}); ${view.sets} matched sets. ${verdict} One window, not replicated. Scored ${view.scored}; data sha256 ${view.hash}.`;
  const raw = (v) => (finite(v) ? String(number(v)) : "");
  view.csv = [
    "label,trending_share,control_share,difference,ci_low,ci_high,matched_sets,scored_at,snapshot_sha256",
    [textCell(String(r.label ?? "")), raw(r.trending_share), raw(r.control_share), raw(r.difference), raw(r.ci_low),
      raw(r.ci_high), raw(r.matched_sets), textCell(String(r.scored_at ?? "")), textCell(String(r.snapshot_sha256 ?? ""))].join(","),
    "",
  ].join("\n");
  return view;
}

// ---- Study progress (results section, before the count) ----
// Counts only, from the same public board. Time-driven: a coin has finished once none of its
// check-ins is still not yet due, whether each one was read or missed. No reading is compared
// with another, so nothing here says what happened to any coin (amendment item 6).
export const ENTRY_END = Date.parse("2026-12-11T23:59:59Z");

export function studyProgress(views, now) {
  // Window 1 only: window-2 coins are on the daily scoreboard instead (rolling rules item 6).
  const main = views.filter((v) => !v.outside && v.window !== 2);
  const finished = main.filter((v) => !v.checks.some((c) => c.state === "not yet due")).length;
  const paired = main.filter((v) => v.lookalikes > 0).length;
  return {
    coins: main.length,
    paired,
    comparisons: main.reduce((n, v) => n + v.lookalikes, 0),
    finished,
    watching: main.length - finished,
    entryOpen: now <= ENTRY_END,
    early: paired < MIN_SETS,
    minSets: MIN_SETS,
  };
}

// One plain line on where the study stands. Words only about time and counts.
export function progressLine(p, now) {
  if (now >= COUNT_ENDS) return "The one-time count window was 15 Dec, 01:15 to 06:00 UTC. The answer page says where the result stands.";
  if (now > ANSWER_AT) return "The count runs on 15 Dec between 01:15 and 06:00 UTC. The answer appears on the results page once it finishes.";
  if (!p.coins) return "No trending coin has joined the study yet.";
  const join = p.entryOpen ? "New trending coins can still join until 11 Dec, 23:59 UTC." : "No new coins join after 11 Dec, 23:59 UTC.";
  const left = p.watching === 0
    ? "Every coin has finished its 72 hours."
    : `${p.watching} ${p.watching === 1 ? "coin is" : "coins are"} still inside ${p.watching === 1 ? "its" : "their"} 72 hours; the last ones finish on 14 Dec.`;
  return `${join} ${left}`;
}

export function earlyLine(p) {
  return p.early
    ? `A firm yes or no needs at least ${p.minSets} trending coins with comparison coins. We have ${p.paired}, so the 15 Dec result will be published as an early read, with no claim either way.`
    : `We have ${p.paired} trending coins with comparison coins, enough for a firm yes or no under our rules.`;
}

export const WHY_WAIT = "Why we wait: the rules were fixed on 8 Dec, before any result existed, and the count runs once. Nobody, us included, can bend the rules to fit the answer.";

// ---- Autopsy (display feature; docs/AUTOPSY_RULES.md) ----
// Shown only once the database opens the two views (after the 15 Dec count). Words are
// neutral: a wallet "removed" or "sold" an amount. Never a motive, never a label for a person.
export const AUTOPSY_EMPTY = "The autopsy opens on 15 Dec after the count.";
export const AUTOPSY_NOTE = "Computed by Trending Autopsy from CoinGecko data. Not CoinGecko fields.";
export const AUTOPSY_EXPLORATORY = "Exploratory: not part of the pre-registered test.";
export const CAUSE_ORDER = ["PULLED", "SOLD_OFF", "MIXED", "FADED", "SURVIVED", "UNKNOWN"];
export const CAUSE_WORDS = {
  PULLED: "Liquidity removed", SOLD_OFF: "Sold down", MIXED: "Removed and sold",
  FADED: "Faded", SURVIVED: "Held up", UNKNOWN: "Not enough data",
};
const REASON_WORDS = {
  no_start_reading: "the start reading is missing",
  no_end_reading: "the 72-hour reading is missing",
  not_supported: "CoinGecko’s liquidity data does not cover this exchange",
  events_missing: "the liquidity events could not be read",
  schema_drift: "CoinGecko’s answer was not in the expected shape",
  capped_events: "there were too many liquidity events to read in full",
  trades_missing: "the trades could not be read in full",
  capped_trades: "there were too many trades to read in full",
  no_add_up: "the money table did not add up within 15%",
  unexplained: "removals and selling together did not explain the drop",
  run_cap: "the call budget ran out before this coin",
};
const FLAG_WORDS = {
  capped: "Some data was capped, so a number may be incomplete.",
  beta_missing: "Holder data is Beta at CoinGecko and some of it was missing.",
  no_quote_price: "A price for the other side of the pair was missing, so no price move was assumed.",
  zero_reading: "The study stored a zero reading for this coin, which counts as no figure.",
  schema_drift: "Part of CoinGecko’s answer was not in the expected shape.",
  not_supported: "CoinGecko’s liquidity data does not cover this exchange.",
  run_cap: "The call budget ran out before this coin was read in full.",
};
const SOLSCAN_TX = /^[1-9A-HJ-NP-Za-km-z]{64,100}$/;

const num = (v) => (v === null || v === undefined || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);
/** Whole dollars; "$0" for nothing; "under $1" for less than a dollar. */
export function dollars(value) {
  const n = num(value);
  if (n === null) return "—";
  if (n <= 0) return "$0";
  return n < 1 ? "under $1" : `$${Math.round(n).toLocaleString("en-US")}`;
}
/** "7xKp…3fQ": first four and last three characters of a wallet address. */
export const walletShort = (a) => {
  const t = String(a ?? "");
  return t.length <= 10 ? t : `${t.slice(0, 4)}…${t.slice(-3)}`;
};
const pct = (v, digits = 0) => `${(Number(v) * 100).toFixed(digits)}%`;

function eventSentence(c) {
  const verb = c.kind === "remove" ? "removed" : "sold";
  const who = c.kind === "sell" ? "a top profit-taking wallet" : "wallet";
  const wallet = c.kind === "sell" ? `${who} ${walletShort(c.wallet)}` : `${who} ${walletShort(c.wallet)}`;
  return `${wallet} ${verb} ${dollars(c.usd)} on ${utc(c.ts)}`;
}

/** Everything the coin page's Autopsy panel shows, from one autopsy_public row. */
export function autopsyView(row) {
  const category = CAUSE_ORDER.includes(row.category) ? row.category : "UNKNOWN";
  const S = num(row.s_usd), E = num(row.e_usd);
  const A = num(row.adds_usd) ?? 0, R = num(row.removes_usd) ?? 0;
  const buy = num(row.buy_usd) ?? 0, sell = num(row.sell_usd) ?? 0;
  const removed = Math.max(0, R - A);
  const sold = Math.max(0, -2 * (buy - sell));
  const reason = REASON_WORDS[row.reason] ?? "the data could not say";

  const how = {
    PULLED: `Most of the drop came from liquidity being removed: ${dollars(R)} went out and ${dollars(A)} was added back.`,
    SOLD_OFF: `Most of the drop came from selling: about ${dollars(sell - buy)} more was sold than bought.`,
    MIXED: "Both removals and selling explain a large part of the drop.",
    FADED: "The money fell, but not by much and without large removals.",
    SURVIVED: "The pool kept most of its money.",
    UNKNOWN: `We cannot say how it lost its money: ${reason}.`,
  }[category];

  const gap = num(row.gap);
  const money = S === null || E === null
    ? "A start or end reading is missing, so there is no money table."
    : `Started with ${dollars(S)}. ${removed > 0 ? `${dollars(removed)} net was taken out.` : "No net removals."} ${
      sold > 0 ? `Selling outweighed buying by about ${dollars(sell - buy)}.` : "Buying matched or outweighed selling."
    } Ended with ${dollars(E)}${gap === null ? "." : `; the table is off by ${Math.abs(gap * 100).toFixed(1)}% of the start money.`}`;

  const cited = (Array.isArray(row.cited) ? row.cited : []).slice(0, 3).map((c) => ({
    text: eventSentence(c),
    href: SOLSCAN_TX.test(String(c.tx ?? "")) ? `https://solscan.io/tx/${c.tx}` : null,
  }));
  const share = num(row.sold_after_share);
  const soldLine = share === null
    ? "There were too few sells by the top profit-taking wallets to say when they sold."
    : `The top profit-taking wallets made ${pct(share)} of their sells after the coin started trending (${row.sold_label}).`;
  const who = [cited[0] ? `${cited[0].text}.` : "No single event of $500 or more stood out.", soldLine].join(" ");

  const extras = [];
  if (num(row.top10_holder_pct) !== null) extras.push(`The ten largest wallets held ${Number(row.top10_holder_pct).toFixed(1)}% of the coin when we read it (Beta data).`);
  if (num(row.holder_change_pct) !== null) extras.push(`The number of holders changed by ${Number(row.holder_change_pct).toFixed(0)}% over the 72 hours (Beta data).`);
  if (row.remover_is_top_holder === true) extras.push("A wallet that removed liquidity is also among the ten largest holders.");
  if (row.remover_is_top_profit === true) extras.push("A wallet that removed liquidity is also among the ten top profit-takers.");

  // The bar splits the start money: taken out, sold down, other (price and fees), left at 72 hours.
  const start = S ?? 0, left = E ?? 0;
  const out = Math.min(removed, start), down = Math.min(sold, Math.max(0, start - out));
  const other = Math.max(0, start - out - down - left);
  const total = Math.max(start, out + down + other + left, 1);
  const parts = [
    ["removed", "Taken out", out], ["sold", "Sold down", down], ["other", "Other (price, fees)", other], ["left", "Left after 72 hours", left],
  ].map(([key, label, usd]) => ({ key, label, usd, text: dollars(usd), share: usd / total }));

  return {
    category, label: CAUSE_WORDS[category], lines: [how, money, who], extras, cited, parts,
    notes: (Array.isArray(row.flags) ? row.flags : []).map((f) => FLAG_WORDS[f]).filter(Boolean),
  };
}

/** The Answer page's table: coins per cause, trending beside comparison. null when empty. */
export function causeTable(rows) {
  const list = Array.isArray(rows) ? rows : [];
  if (!list.length) return null;
  const count = (kind, cat) => list.filter((r) => r.subject_kind === kind && r.category === cat).reduce((t, r) => t + Number(r.n || 0), 0);
  const lines = CAUSE_ORDER.map((cat) => ({ label: CAUSE_WORDS[cat], trending: count("treated", cat), comparison: count("control", cat) }));
  return {
    lines,
    totals: { trending: lines.reduce((t, l) => t + l.trending, 0), comparison: lines.reduce((t, l) => t + l.comparison, 0) },
  };
}

// ---- A coin's own links (GeckoTerminal's public pool info, read in the browser) ----
// Quote coins a pool trades against: never the coin the page is about.
export const QUOTE_MINTS = new Set([
  "So11111111111111111111111111111111111111112", // wrapped SOL
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
]);

export const socialUrl = (address) => isAddress(address)
  ? `https://api.geckoterminal.com/api/v2/networks/solana/pools/${address}/info`
  : null;

function safeHttps(value, hosts) {
  if (typeof value !== "string" || value.length > 200) return null;
  let u;
  try { u = new URL(value.trim()); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password) return null;
  if (hosts && !hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`))) return null;
  return u.href;
}

/**
 * The coin's website and social accounts as GeckoTerminal lists them, checked for
 * shape only. Returns [] when there are none and null when the reply is unreadable.
 */
export function socialLinks(json) {
  const items = Array.isArray(json?.data) ? json.data : null;
  if (!items) return null;
  const coin = items.map((i) => i?.attributes ?? {}).find((a) => typeof a.address === "string" && !QUOTE_MINTS.has(a.address));
  if (!coin) return [];
  const out = [];
  const site = safeHttps(Array.isArray(coin.websites) ? coin.websites[0] : null);
  if (site) out.push({ kind: "Website", href: site, text: new URL(site).hostname.replace(/^www\./, "") });
  if (typeof coin.twitter_handle === "string" && /^[A-Za-z0-9_]{1,15}$/.test(coin.twitter_handle))
    out.push({ kind: "X", href: `https://x.com/${coin.twitter_handle}`, text: `@${coin.twitter_handle}` });
  if (typeof coin.telegram_handle === "string" && /^[A-Za-z0-9_]{5,32}$/.test(coin.telegram_handle))
    out.push({ kind: "Telegram", href: `https://t.me/${coin.telegram_handle}`, text: `t.me/${coin.telegram_handle}` });
  const discord = safeHttps(coin.discord_url, ["discord.gg", "discord.com"]);
  if (discord) out.push({ kind: "Discord", href: discord, text: "Discord" });
  return out;
}

/** When the pool was created, from its entry time and its age then. */
export function createdAt(t0, ageSeconds) {
  const t = Date.parse(t0);
  if (ageSeconds === null || ageSeconds === undefined || ageSeconds === "") return "—";
  const a = Number(ageSeconds);
  if (Number.isNaN(t) || !Number.isFinite(a) || a < 0) return "—";
  return utc(new Date(t - a * 1000).toISOString());
}

// ---- Rolling rules v1 (docs/METHODOLOGY_AMENDMENT_2026-12-12_ROLLING.md) ----
// Coin results (item 7) and the daily scoreboard (items 9 to 13), from the public coin-result and
// scoreboard views. Words come from the row's status code, never from free text.
// Second lock, on top of the database's: nothing is shown before the 15 Dec 01:15 UTC count
// (rules of 8 Dec), whatever a row says.
export const ROLLING_OPENS = ANSWER_AT;
const COIN_WORDS = {
  collapse: "Coin’s money fell 80% or more",
  migration: "Pool fell 80% or more, coin’s money held",
  drop_unclear: "Pool fell 80% or more, coin-wide unclear",
  no_drop: "No 80% drop seen",
  censored: "Stopped: it trended",
  not_enough_data: "Not enough data",
};
export const RESULT_HOURS = 74; // 72-hour check, its 60-minute retry, and the hourly publishing job

export function coinResult(rows, address, now = Date.now()) {
  if (!Array.isArray(rows) || now < ROLLING_OPENS) return null;
  const mine = rows.find((r) => r.role === "trending" && r.pool === address);
  if (!mine) return null;
  const word = (r) => COIN_WORDS[r.status] ?? "Not enough data";
  const at = (r) => (finite(r.status_at_h) ? ` (first seen at ${number(r.status_at_h)}h)` : "");
  const looks = rows.filter((r) => r.event_id === mine.event_id && r.role === "lookalike")
    .sort((a, b) => String(a.pool).localeCompare(String(b.pool)))
    .map((r) => ({ address: cleanText(r.pool, ""), words: word(r) + at(r),
      start: money(r.l0) ?? "—", end: money(r.l_72h) ?? "no figure" }));
  return { words: word(mine) + at(mine), window: number(mine.study_window), start: money(mine.l0) ?? "—",
    end: money(mine.l_72h) ?? "no figure", lookalikes: looks };
}

// Time left until a coin's result is due to be published. Time only, no outcome.
export function resultClock(t0, now, window = 2) {
  if (window === 1) return now < ANSWER_AT
    ? "This coin’s result is published after the 15 Dec count."
    : "This coin’s result appears here shortly after the 15 Dec count.";
  const due = Date.parse(t0) + RESULT_HOURS * 3600 * 1000;
  if (Number.isNaN(due)) return "";
  const left = due - now;
  if (left <= 0) return "Result due now: it appears here once its last check-in is in.";
  const h = Math.ceil(left / 3600000);
  return h <= 1 ? "Result in under an hour." : `Result in about ${h} hours.`;
}

const LOOK_SETS = [74, 111, 148];
export function scoreboardView(row, now = Date.now()) {
  if (!row || now < ROLLING_OPENS) return null;
  const n = finite(row.comparable_sets) ? number(row.comparable_sets) : 0;
  const share = (v) => (finite(v) ? percent(v) : "not yet");
  const head = n
    ? `Since 15 Dec: of ${n} trending ${n === 1 ? "coin" : "coins"} with a finished comparison, ${share(row.trending_share)} lost most of their money (80% or more) within 3 days. Similar coins that did not trend: ${share(row.control_share)}.`
    : "Since 15 Dec: no trending coin has finished its 3 days with a comparison yet.";
  let label;
  if (row.label === "answer") {
    const k = finite(row.answer_check) ? number(row.answer_check) : null;
    const sets = k ? LOOK_SETS[k - 1] : null;
    label = `Answer from fixed check ${k ?? "?"} (${sets ?? "?"} comparisons): trending coins lost most of their money ${row.answer === "less_often" ? "less" : "more"} often than similar coins that did not trend.`;
  } else if (row.label === "no_difference_shown") {
    label = "No difference shown at this size: none of the three fixed checks found one.";
  } else if (row.label === "too_early") {
    label = `Too early: shown, not a finding. A first fixed check comes at ${row.next_check_sets ?? 74} comparisons (now ${n}).`;
  } else {
    label = `Early read: no claim either way. The next fixed check comes at ${row.next_check_sets ?? "?"} comparisons (now ${n}).`;
  }
  const range = finite(row.ci_low) && finite(row.ci_high) ? `${signed(row.ci_low)} to ${signed(row.ci_high)} points` : "not computed";
  return { head, label, range, day: cleanText(row.day, ""), limited: row.data_quality_limited === true };
}
