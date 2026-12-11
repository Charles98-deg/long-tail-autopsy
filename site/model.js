// Pure view-model: rows in, display strings out. No DOM, no network.
// Sealing (amendment item 6): nothing here compares a reading with the entry
// reading or one pool with another. Keep it that way.

const HOURS = [1, 6, 24, 48, 72];
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const COLLECTION_START = "2026-12-08T19:30:01Z";
const COLLECTION_END = Date.parse("2026-12-15T01:00:00Z");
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
    entered: utc(row.t0),
    age: age(row.age_at_t0_s),
    entry: money(row.l0_usd) ?? "—",
    share: Number.isFinite(w) ? `${Math.round(w * 100)}%` : "—",
    outside,
    badges: [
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

// Back navigation. Where "Back" goes when the visitor has no earlier page on
// this site (they opened a shared link): a coin goes to the coin list, every
// other page goes home. The home page shows no back bar.
export function backFallback(view) {
  if (view === "home") return null;
  return view === "pool" ? { href: "#tracker", label: "All coins" } : { href: "#home", label: "Home" };
}

// The pages visited on this site in this tab, oldest first. A hash change that
// lands on the page before the current one is a step back; anything else is a
// step forward. Kept short so it never grows without bound.
export function nextTrail(trail, hash, max = 50) {
  const h = hash || "#home";
  if (trail.length >= 2 && trail[trail.length - 2] === h) return trail.slice(0, -1);
  if (trail[trail.length - 1] === h) return trail;
  return [...trail, h].slice(-max);
}

// The day the one answer is counted. The same moment the lock badge names.
export const ANSWER_AT = Date.parse("2026-12-15T01:15:00Z");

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
      ? `Collection for this study ended on 15 Dec 2026. Last update ${utc(status.last_run_at)}.`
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
export const SEAL_BOARD = "The final answer is locked until 15 Dec 2026, 01:15 UTC";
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
  if (now > COLLECTION_END) return { live: false, text: "○ CLOSED · collection ended 15 Dec 2026" };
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
