// Pure view-model of the public site. All rows here are made up.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as m from "../site/model.js";

const root = join(import.meta.dir, "..");
const contract = JSON.parse(readFileSync(join(root, "docs/contract.json"), "utf8"));
const row = (over: Record<string, unknown> = {}) => ({ ...contract.board_v.example, ...over });
const NOW = Date.parse("2026-12-09T17:10:00Z");
const AFTER = Date.parse("2026-12-15T01:15:00Z");
const A = "EXAMPLE1111111111111111111111111111111111111";
const B = "So11111111111111111111111111111111111111112";

// A pool that has plainly fallen: the sealing tests must see no verdict about it.
const fallen = row({
  l0_usd: 80000,
  chk_1h_state: "read", chk_1h_l_usd: 40000,
  chk_6h_state: "read", chk_6h_l_usd: 9000,
  chk_24h_state: "read", chk_24h_l_usd: 500,
  chk_48h_state: "read", chk_48h_l_usd: 400,
  chk_72h_state: "read", chk_72h_l_usd: 300,
});
const OUTCOME_WORDS = /lost|80%|20%|dropp?ed|\bdrop\b|collapse|rug|scam|safe|dead|of entry|left/i;

describe("formatting", () => {
  test("money is whole dollars; unusable values give null", () => {
    expect(m.money(64663.4)).toBe("$64,663");
    expect(m.money("122958")).toBe("$122,958");
    expect(m.money(0.4)).toBe("under $1");
    for (const bad of [null, undefined, "", "x", NaN, Infinity, 0, -5]) expect(m.money(bad)).toBeNull();
  });

  test("age", () => {
    expect(m.age(49620)).toBe("13h 47m");
    expect(m.age(124000)).toBe("1d 10h");
    expect(m.age(300)).toBe("5m");
    expect(m.age(null)).toBe("—");
    expect(m.age(-1)).toBe("—");
  });

  test("times are UTC", () => {
    expect(m.utc("2026-12-09T10:15:00+00:00")).toBe("9 Dec 2026 10:15 UTC");
    expect(m.utc("2026-12-09T11:15:00+01:00")).toBe("9 Dec 2026 10:15 UTC");
    expect(m.utc("nonsense")).toBe("—");
  });

  test("addresses", () => {
    expect(m.isAddress(A)).toBe(true);
    expect(m.isAddress(B)).toBe(true);
    for (const bad of ["", "abc", `${A}/../x`, "javascript:alert(1)", "O".repeat(44), null])
      expect(m.isAddress(bad)).toBe(false);
    expect(m.shortAddr(A)).toBe("EXAM…1111");
  });

  test("external links are built only for real addresses", () => {
    expect(m.links(A)).toEqual({
      gecko: `https://www.geckoterminal.com/solana/pools/${A}`,
      solscan: `https://solscan.io/account/${A}`,
    });
    expect(m.links("x?y=1")).toBeNull();
  });
});

describe("hostile text", () => {
  test("markup stays literal text, control and bidi characters go", () => {
    expect(m.cleanText('<img src=x onerror=alert(1)>', "-")).toBe('<img src=x onerror=alert(1)>');
    expect(m.cleanText("AB\u202eCD\u0000\n\u200bE", "-")).toBe("ABCD E");
  });

  test("empty, missing and huge names", () => {
    expect(m.poolView(row({ pool_name: null }), NOW).name).toBe("Unnamed coin");
    expect(m.poolView(row({ pool_name: " \u202e " }), NOW).name).toBe("Unnamed coin");
    expect(m.poolView(row({ dex_id: null }), NOW).dex).toBe("exchange not given");
    expect(m.poolView(row({ pool_name: "x".repeat(5000) }), NOW).name.length).toBeLessThanOrEqual(120);
  });

  test("no site script writes HTML from strings", () => {
    for (const f of ["app.js", "model.js"])
      expect(readFileSync(join(root, "site", f), "utf8"))
        .not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/);
  });
});

describe("coin's own links", () => {
  const coin = (a: Record<string, unknown>) => ({ data: [
    { attributes: { address: "So11111111111111111111111111111111111111112", websites: ["https://solana.com"], twitter_handle: "solana" } },
    { attributes: { address: "Coin1111111111111111111111111111111111111111", ...a } },
  ] });
  test("reads the coin, never the SOL side", () => {
    const l = m.socialLinks(coin({ websites: ["https://www.example.com/x"], twitter_handle: "ex_coin", telegram_handle: "excoin_chat", discord_url: "https://discord.gg/abc" }));
    expect(l.map((x: any) => x.kind)).toEqual(["Website", "X", "Telegram", "Discord"]);
    expect(l[0]).toEqual({ kind: "Website", href: "https://www.example.com/x", text: "example.com" });
    expect(l[1].href).toBe("https://x.com/ex_coin");
    expect(l[2].href).toBe("https://t.me/excoin_chat");
  });
  test("drops anything not shaped like a safe link", () => {
    const l = m.socialLinks(coin({ websites: ["javascript:alert(1)"], twitter_handle: "bad handle!", telegram_handle: "x", discord_url: "https://evil.example/discord.gg" }));
    expect(l).toEqual([]);
    expect(m.socialLinks(coin({ websites: ["http://plain.example"] }))).toEqual([]);
    expect(m.socialLinks(coin({ websites: ["https://user:pw@example.com"] }))).toEqual([]);
  });
  test("no links and unreadable replies are told apart", () => {
    expect(m.socialLinks(coin({}))).toEqual([]);
    expect(m.socialLinks({})).toBeNull();
    expect(m.socialLinks(null)).toBeNull();
  });
  test("asks GeckoTerminal only for a real pool address", () => {
    expect(m.socialUrl("EXAMPLE1111111111111111111111111111111111111")).toContain("/networks/solana/pools/EXAMPLE1111111111111111111111111111111111111/info");
    expect(m.socialUrl("../../x")).toBeNull();
  });
  test("pool creation time is entry time minus age", () => {
    expect(m.createdAt("2026-12-09T10:15:00+00:00", 49620)).toBe("8 Dec 2026 20:28 UTC");
    expect(m.createdAt("2026-12-09T10:15:00+00:00", null)).toBe("—");
  });
});

describe("statuses", () => {
  test("window 2 coins carry a Window 2 badge; window 1 coins do not", () => {
    expect(m.poolView(row({ t0: "2026-12-17T10:00:00Z" }), NOW).badges).toContain("Window 2");
    expect(m.poolView(row({ t0: "2026-12-17T10:00:00Z" }), NOW).window).toBe(2);
    expect(m.poolView(row({ t0: "2026-12-10T10:00:00Z" }), NOW).badges).not.toContain("Window 2");
  });
  const badges = (over: Record<string, unknown>) => m.poolView(row(over), NOW).badges;
  const allRead = Object.fromEntries(
    ["1h", "6h", "24h", "48h", "72h"].map((h) => [`chk_${h}_state`, "read"]));

  test("tracking while a check is not yet due", () => {
    expect(badges({ chk_6h_state: "read" })).toEqual(["Watching"]);
  });
  test("missed check beside tracking", () => {
    expect(badges({})).toEqual(["Watching", "Missed check-in"]);
  });
  test("outside main group is added from the label", () => {
    expect(badges({ group_label: "Outside main group", chk_6h_state: "read" }))
      .toEqual(["Watching", "Shown, not counted"]);
  });
  test("all checks done carries no status word", () => {
    expect(badges(allRead)).toEqual([]);
    expect(m.poolView(row(allRead), NOW).progress).toBe("6 of 6 check-ins done");
  });
  test("progress counts the entry reading, and names the next check", () => {
    const v = m.poolView(row(), NOW);
    expect(v.progress).toBe("2 of 6 check-ins done");
    expect(v.next).toBe("next check-in (24h) in about 17h");
    expect(m.poolView(row(), Date.parse("2026-12-10T10:20:00Z")).next).toBe("24h check-in due now");
  });
});

describe("check readings", () => {
  const check = (over: Record<string, unknown>, label: string) =>
    m.poolView(row(over), NOW).checks.find((c: any) => c.label === label);

  test("read with a value shows dollars", () => {
    expect(check({}, "1h").text).toBe("$61,000");
  });
  test("read with a null or zero value shows read and a dash", () => {
    for (const value of [null, 0])
      expect(check({ chk_6h_state: "read", chk_6h_l_usd: value }, "6h").text).toBe("no figure");
  });
  test("missed and not yet due never show a number", () => {
    expect(check({ chk_6h_l_usd: 5 }, "6h").text).toBe("missed (request failed)");
    expect(check({ chk_24h_l_usd: 5 }, "24h").text).toBe("not yet due");
  });
  test("entry comes first", () => {
    expect(m.poolView(row(), NOW).checks.map((c: any) => c.label))
      .toEqual(["Start", "1h", "6h", "24h", "48h", "72h"]);
  });
  test("chart has dots for real positive readings only", () => {
    expect(m.poolView(row(), NOW).dots.map((d: any) => [d.slot, d.value])).toEqual([[0, 64000], [1, 61000]]);
  });
});

describe("sealing", () => {
  test("a fallen pool gets no outcome word, percent or comparison", () => {
    const { share, ...view } = m.poolView(fallen, NOW);
    expect(JSON.stringify(view)).not.toMatch(OUTCOME_WORDS);
    expect(JSON.stringify(view)).not.toContain("%");
    expect(share).toBe("93%"); // w: allowed by amendment item 6, not a percent of entry
  });

  test("lookalikes are a count only, at most three", () => {
    expect(m.poolView(row({ control_count: 3 }), NOW).lookalikes).toBe(3);
    expect(m.poolView(row({ control_count: 9 }), NOW).lookalikes).toBe(3);
    expect(m.poolView(row({ control_count: null }), NOW).lookalikes).toBe(0);
  });

  test("totals are counts, with no money and no rates", () => {
    const counts = m.followCounts([m.poolView(fallen, NOW), m.poolView(row({ pool_address: B, group_label: "Outside main group", control_count: 0 }), NOW)]);
    expect(counts).toEqual({ pools: 2, outside: 1, lookalikes: 3, read: 8, missed: 1 });
  });
});

describe("search and routes", () => {
  const views = [m.poolView(row(), NOW), m.poolView(row({ pool_address: B, pool_name: "OTHER / SOL" }), NOW)];

  test("filters by name or address", () => {
    expect(m.search(views, "other").rows.map((v: any) => v.address)).toEqual([B]);
    expect(m.search(views, A).rows.map((v: any) => v.address)).toEqual([A]);
    expect(m.search(views, "").rows.length).toBe(2);
  });
  test("only a full address with no row is Not in study", () => {
    const missing = "9".repeat(44);
    expect(m.search(views, missing)).toEqual({ rows: [], notInStudy: missing });
    expect(m.search(views, "nothing").notInStudy).toBeNull();
  });
  test("routes", () => {
    expect(m.parseRoute("")).toEqual({ view: "home" });
    expect(m.parseRoute("#home")).toEqual({ view: "home" });
    expect(m.parseRoute("#tracker")).toEqual({ view: "board" });
    expect(m.parseRoute("#board")).toEqual({ view: "board" });
    expect(m.parseRoute("#answer")).toEqual({ view: "finding" });
    expect(m.parseRoute("#finding")).toEqual({ view: "finding" });
    expect(m.parseRoute("#method")).toEqual({ view: "method" });
    expect(m.parseRoute(`#pool/${A}`)).toEqual({ view: "pool", address: A });
    expect(m.parseRoute("#pool/<script>")).toEqual({ view: "pool", address: null });
    expect(m.parseRoute("#whatever")).toEqual({ view: "home" });
  });

  test("back fallbacks stay on this site", () => {
    expect(m.backFallback("pool")).toBe("#tracker");
    for (const view of ["board", "finding", "method"]) expect(m.backFallback(view)).toBe("#home");
    expect(m.backFallback("home")).toBeNull();
  });

  test("route trail returns to the preceding in-site page", () => {
    const trail = ["#home"];
    const tracker = m.nextTrail(trail, "#tracker");
    const coin = m.nextTrail(tracker, `#pool/${A}`);
    expect(m.nextTrail(coin, "#tracker")).toEqual(tracker);
    expect(m.nextTrail([`#pool/${A}`], "#home")).toEqual([`#pool/${A}`, "#home"]);
    expect(m.nextTrail(["#home"], "#tracker")).toEqual(["#home", "#tracker"]);
  });
});

describe("stale banner", () => {
  const status = (over: Record<string, unknown> = {}) => ({ ...contract.status_v.example, last_run_at: "2026-12-09T17:00:00Z", last_status: "ok", brake_stopped: false, ...over });
  const at = (iso: string) => Date.parse(iso);

  test("silent up to 30 minutes, then shown", () => {
    expect(m.banner(status(), at("2026-12-09T17:30:00Z"))).toBeNull();
    expect(m.banner(status(), at("2026-12-09T17:31:00Z"))).toContain("31 minutes");
  });
  test("honest about no run, a bad read and the brake", () => {
    expect(m.banner(null, NOW)).toContain("first scheduled check has not finished");
    expect(m.banner(status({ last_run_at: "?" }), NOW)).toContain("Could not tell");
    expect(m.banner(status({ brake_stopped: true }), at("2026-12-09T17:01:00Z"))).toContain("daily limit on CoinGecko requests");
    expect(m.banner(status({ last_status: "failed" }), at("2026-12-09T17:01:00Z"))).toContain("failed");
  });
  test("after collection ends it says so", () => {
    expect(m.banner(status({ last_run_at: "2026-12-31T01:00:00Z" }), at("2026-12-31T12:00:00Z"))).toContain("ended");
  });
});

describe("result after the reveal", () => {
  const result = (over: Record<string, unknown> = {}) => ({ ...contract.result_v.example, ...over });

  test("shares, difference and range", () => {
    const v = m.resultView(result());
    expect([v.trending, v.control, v.difference, v.range]).toEqual(["50.0%", "40.0%", "+10.0 points", "-2.0 to +22.0 points"]);
    expect(v.sets).toBe("100");
  });
  test("a range holding zero makes no directional claim", () => {
    expect(m.resultView(result()).verdict).toContain("no claim either way");
  });
  test("fewer than 100 sets is exploratory even when the range excludes zero", () => {
    const v = m.resultView(result({ matched_sets: 99, ci_low: 0.05 }));
    expect(v.verdict).toContain("Too early to say");
    expect(v.verdict).toContain("no claim either way");
  });
  test("100 sets and a range clear of zero allows a direction", () => {
    expect(m.resultView(result({ ci_low: 0.01 })).verdict).toContain("more often than comparison coins");
    expect(m.resultView(result({ ci_low: -0.3, ci_high: -0.01, difference: -0.1 })).verdict).toContain("less often than comparison coins");
  });
  test("missing numbers are said to be missing, never guessed", () => {
    const v = m.resultView(result({ trending_share: null, ci_low: null }));
    expect(v.trending).toBe("not computed");
    expect(v.range).toBe("not computed");
    expect(v.verdict).toContain("no claim either way");
  });
  test("always one window, not replicated; citation carries the hash", () => {
    const v = m.resultView(result());
    expect(v.citation).toContain("not replicated");
    expect(v.citation).toContain(contract.result_v.example.snapshot_sha256);
    expect(v.citation).toContain("EXAMPLE, NOT REAL DATA");
  });
  test("csv cannot start a spreadsheet formula", () => {
    expect(m.resultView(result({ label: '=HYPERLINK("x")' })).csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});

describe("static page", () => {
  const html = readFileSync(join(root, "site/index.html"), "utf8");
  const css = readFileSync(join(root, "site/style.css"), "utf8");

  test("footer is in the HTML itself", () => {
    const footer = html.match(/<footer[\s\S]*<\/footer>/)?.[0] ?? "";
    expect(footer).toContain('href="https://www.coingecko.com/en/api/');
    expect(footer).toContain('src="coingecko-api-logo.svg"');
    expect(footer).toContain("Data powered by");
    expect(footer).toContain("On-chain data provided by");
    expect(footer).toContain("Statuses and results are computed by Trending Autopsy from CoinGecko data. They are not CoinGecko fields.");
    expect(footer).toContain("Not trading advice");
    expect(css).toMatch(/\.powered[^}]*font-size:\s*var\(--font-size-14\)/);
  });
  test("exact attribution text sits in the footer of every page, as a link, 14px", () => {
    const footer = html.match(/<footer[\s\S]*<\/footer>/)?.[0] ?? "";
    expect(footer).toMatch(/<a class="credit" href="https:\/\/www\.coingecko\.com\/[^"]*"[^>]*>Powered by CoinGecko<\/a>/);
    expect(css).toMatch(/\.credit[^}]*font-size:\s*var\(--font-size-14\)/);
  });
  test("CSP is the agreed one, with nothing inline", () => {
    expect(html).toContain(`content="default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self' https://obxkozvwllerfnvrgngh.supabase.co https://api.geckoterminal.com https://api.mainnet-beta.solana.com https://solana-rpc.publicnode.com; img-src 'self' data:; base-uri 'none'; form-action 'none'"`);
    expect(html).not.toMatch(/\sstyle=|<style|\son\w+=/);
    expect(html).not.toMatch(/<script(?![^>]*\ssrc=)/);
    expect(html).not.toContain("data/");
  });
  test("footer names the builder; the X link stays hidden until config names an account", () => {
    const footer = html.match(/<footer[\s\S]*<\/footer>/)?.[0] ?? "";
    expect(footer).toContain("Built by Charles (Shar-le)");
    expect(footer).toMatch(/<span id="xfollow" hidden>/);
    const config = readFileSync(join(root, "site/config.js"), "utf8");
    expect(config).toMatch(/export const X_URL = "(https:\/\/x\.com\/[A-Za-z0-9_]{1,15})?";/);
  });
  test("robots file and sitemap point at the main address", () => {
    expect(readFileSync(join(root, "site/robots.txt"), "utf8")).toContain("Sitemap: https://trendautopsy.vercel.app/sitemap.xml");
    expect(readFileSync(join(root, "site/sitemap.xml"), "utf8")).toContain("<loc>https://trendautopsy.vercel.app/</loc>");
  });
  test("visitor analytics loads from this site only, with no inline script", () => {
    expect(html).toContain('<script src="insights.js"></script>');
    expect(html).toContain('<script defer src="/_vercel/insights/script.js"></script>');
  });
  test("lookalikes are described as up to three", () => {
    const src = readFileSync(join(root, "site/app.js"), "utf8");
    expect(src).toContain("up to three");
    expect(src).not.toMatch(/two lookalikes|24h trading volume/i);
    expect(src).not.toContain("site/data");
  });
});

describe("board top: live line, seals, case numbers", () => {
  const status = (over: Record<string, unknown> = {}) => ({ last_run_at: "2026-12-09T17:05:00Z", last_status: "ok", brake_stopped: false, ...over });
  const waiting = m.poolView(row({ chk_1h_state: "not yet due" }), NOW);
  const done = m.poolView(
    row({ chk_1h_state: "read", chk_6h_state: "read", chk_24h_state: "read", chk_48h_state: "read", chk_72h_state: "read" }), NOW);

  test("open cases counts pools with a check not yet due", () => {
    expect(m.openCases([waiting, done, waiting])).toBe(2);
    expect(m.openCases([])).toBe(0);
  });

  test("next check is 1 to 15 minutes, on the quarter-hour grid", () => {
    const at = (iso: string) => m.nextCheckMin(Date.parse(iso));
    expect(at("2026-12-09T10:52:00Z")).toBe(8);
    expect(at("2026-12-09T10:59:30Z")).toBe(1);
    expect(at("2026-12-09T11:00:00Z")).toBe(15);
    expect(at("2026-12-09T11:14:59Z")).toBe(1);
  });

  test("live line says LIVE with the counts when the heartbeat is fresh", () => {
    const l = m.liveLine(status(), [waiting, done], NOW);
    expect(l.live).toBe(true);
    expect(l.text).toBe("● LIVE · watching 1 coin · next check in 5 min");
  });

  test("live line drops the case count while the board is unknown", () => {
    expect(m.liveLine(status(), null, NOW).text).toBe("● LIVE · next check in 5 min");
  });

  test("stale, failed, stopped, missing: not live, with a different shape and words", () => {
    for (const s of [status({ last_run_at: "2026-12-09T15:00:00Z" }), status({ last_status: "failed" }), status({ brake_stopped: true }), null]) {
      const l = m.liveLine(s, [waiting], NOW);
      expect(l.live).toBe(false);
      expect(l.text.startsWith("○ NOT LIVE")).toBe(true);
    }
  });

  test("after collection ends the line says closed", () => {
    const l = m.liveLine(status(), [waiting], Date.parse("2026-12-31T02:00:00Z"));
    expect(l).toEqual({ live: false, text: "○ CLOSED · collection ended 31 Dec 2026" });
  });

  test("case numbers follow entry order and ignore the row order", () => {
    const rows = [row({ pool_address: "b", t0: "2026-12-09T10:00:00Z" }), row({ pool_address: "a", t0: "2026-12-08T20:00:00Z" })];
    const n = m.caseNumbers(rows);
    expect(n.get("a")).toBe(1);
    expect(n.get("b")).toBe(2);
  });

  test("seals carry no data", () => {
    // Reworded 12 Dec (owner's ask): "locked" read to visitors as hidden results. Same date, still no data in it.
    expect(m.SEAL_BOARD).toBe("Counted once, on 15 Dec 2026, 01:15 UTC");
    expect(m.SEAL_POOL).toBe("No verdict on a single coin");
  });
});

describe("home page example coin", () => {
  const mk = (address: string, over: Record<string, unknown>) => ({ ...m.poolView(row({ pool_address: address, ...over }), NOW), no: 1 });
  test("picks a counted coin with the most check-ins done, earliest on ties, and ignores the dollar amounts", () => {
    const a = { ...mk(A, { chk_1h_state: "read", chk_1h_l_usd: "5" }), no: 2 };
    const b = { ...mk(B, { chk_1h_state: "read", chk_1h_l_usd: "9999999" }), no: 1 };
    expect(m.storyPick([a, b])?.address).toBe(B);
    const richer = { ...mk(A, { chk_1h_state: "read", chk_1h_l_usd: "1", chk_6h_state: "read", chk_6h_l_usd: "1" }), no: 3 };
    expect(m.storyPick([b, richer])?.address).toBe(A);
  });
  test("never picks a coin that is shown but not counted", () => {
    const outside = mk(A, { group_label: "Outside main group", chk_1h_state: "read", chk_1h_l_usd: "5" });
    expect(m.storyPick([outside])).toBeNull();
  });
});

describe("landing page helpers", () => {
  test("countdown counts down to the answer, then says done", () => {
    expect(m.countdown(Date.parse("2026-12-10T15:00:00Z"))).toEqual({ done: false, days: 4, hours: 10, minutes: 15, seconds: 0 });
    expect(m.countdown(Date.parse("2026-12-15T01:15:00Z")).done).toBe(true);
    expect(m.countdown(Date.parse("2027-01-01T00:00:00Z")).done).toBe(true);
  });
  test("journey sentence is two dollar readings and nothing computed", () => {
    const v = m.poolView(row({ chk_1h_state: "read", chk_1h_l_usd: 2229, chk_6h_state: "not yet due" }), NOW);
    expect(m.journey(v)).toBe("Started with $61,000. At 1h: $2,229.".replace("$61,000", v.entry));
    expect(m.journey(v)).not.toMatch(/%|lost|fell|dropped|down|up/i);
    const fresh = m.poolView(row({ chk_1h_state: "not yet due", chk_6h_state: "not yet due", chk_24h_state: "not yet due", chk_48h_state: "not yet due", chk_72h_state: "not yet due" }), NOW);
    expect(m.journey(fresh)).toContain("No check-in after the start has a figure yet");
    expect(m.latestRead(fresh)).toBeNull();
  });
});

describe("back navigation", () => {
  test("every page but home has a fallback for Back", () => {
    expect(m.backFallback("home")).toBeNull();
    // main's back-navigation commit (f774124) returns the link alone, not { href, label }.
    expect(m.backFallback("pool")).toBe("#tracker");
    for (const v of ["board", "finding", "method"]) expect(m.backFallback(v)).toBe("#home");
  });

  test("the trail grows on new pages and shrinks on a step back", () => {
    let t = ["#home"];
    t = m.nextTrail(t, "#tracker");
    t = m.nextTrail(t, `#pool/${A}`);
    expect(t).toEqual(["#home", "#tracker", `#pool/${A}`]);
    t = m.nextTrail(t, "#tracker"); // the browser stepped back
    expect(t).toEqual(["#home", "#tracker"]);
    t = m.nextTrail(t, "");         // back to the landing page, which has no hash
    expect(t).toEqual(["#home"]);
  });

  test("a shared link opens with nothing to step back to", () => {
    expect(m.nextTrail([`#pool/${A}`], `#pool/${A}`)).toEqual([`#pool/${A}`]);
  });

  test("the trail stays short", () => {
    let t: string[] = [];
    for (let i = 0; i < 80; i++) t = m.nextTrail(t, `#p${i}`);
    expect(t.length).toBe(50);
    expect(t[49]).toBe("#p79");
  });
});

describe("study progress before the count", () => {
  const all = (over: Record<string, unknown>) => row({
    chk_1h_state: "read", chk_1h_l_usd: 1, chk_6h_state: "read", chk_6h_l_usd: 1, chk_24h_state: "read", chk_24h_l_usd: 1,
    chk_48h_state: "missed (request failed)", chk_72h_state: "read", chk_72h_l_usd: 1, ...over });
  const done = m.poolView(all({ control_count: 3 }), NOW);
  const doneFallen = m.poolView({ ...fallen, pool_address: B, control_count: 0 }, NOW);
  const watching = m.poolView(row({ chk_72h_state: "not yet due", control_count: 2 }), NOW);
  const outside = m.poolView(all({ group_label: "Outside main group", control_count: 3 }), NOW);
  const AFTER_ENTRY = Date.parse("2026-12-12T08:00:00Z");

  test("counts main-group coins, comparisons and finished coins only", () => {
    const pr = m.studyProgress([done, doneFallen, watching, outside], AFTER_ENTRY);
    expect(pr).toEqual({ coins: 3, paired: 2, comparisons: 5, finished: 2, watching: 1, entryOpen: false, early: true, minSets: 100 });
  });

  test("a missed check-in still counts as finished: finishing is about time, not readings", () => {
    expect(m.studyProgress([done], AFTER_ENTRY).finished).toBe(1);
  });

  test("progress says nothing about what happened to any coin", () => {
    const pr = m.studyProgress([done, doneFallen, watching], AFTER_ENTRY);
    const words = [m.progressLine(pr, AFTER_ENTRY), m.earlyLine(pr), m.WHY_WAIT, JSON.stringify(pr)].join(" ");
    expect(words).not.toMatch(OUTCOME_WORDS);
    expect(words).not.toContain("%");
  });

  test("lines follow the clock and the counts", () => {
    const pr = m.studyProgress([done, watching], AFTER_ENTRY);
    expect(m.progressLine(pr, AFTER_ENTRY)).toBe("No new coins join after 11 Dec, 23:59 UTC. 1 coin is still inside its 72 hours; the last ones finish on 14 Dec.");
    const open = m.studyProgress([done], NOW);
    expect(m.progressLine(open, NOW)).toBe("New trending coins can still join until 11 Dec, 23:59 UTC. Every coin has finished its 72 hours.");
    expect(m.progressLine(pr, Date.parse("2026-12-15T02:00:00Z"))).toBe("The count runs on 15 Dec between 01:15 and 06:00 UTC. The answer appears on the results page once it finishes.");
    expect(m.progressLine(pr, Date.parse("2026-12-15T06:00:00Z"))).toBe("The one-time count window was 15 Dec, 01:15 to 06:00 UTC. The answer page says where the result stands.");
    expect(m.progressLine(m.studyProgress([], AFTER_ENTRY), AFTER_ENTRY)).toBe("No trending coin has joined the study yet.");
    expect(m.earlyLine(pr)).toBe("A firm yes or no needs at least 100 trending coins with comparison coins. We have 2, so the 15 Dec result will be published as an early read, with no claim either way.");
  });
});

describe("rolling rules v1: coin results, clock, scoreboard", () => {
  const rows = [
    { event_id: "e", pool: "T1", role: "trending", study_window: 2, status: "collapse", status_at_h: 24, l0: 1000, l_72h: 100 },
    { event_id: "e", pool: "C2", role: "lookalike", study_window: 2, status: "no_drop", status_at_h: null, l0: 900, l_72h: 880 },
    { event_id: "e", pool: "C1", role: "lookalike", study_window: 2, status: "censored", status_at_h: null, l0: 800, l_72h: null },
    { event_id: "f", pool: "T9", role: "trending", study_window: 2, status: "weird", l0: 1, l_72h: 1 },
  ];
  test("a coin result names its status and its lookalikes, in a fixed order", () => {
    const r = m.coinResult(rows, "T1", AFTER)!;
    expect(r.words).toBe("Coin’s money fell 80% or more (first seen at 24h)");
    expect(r.lookalikes.map((l: any) => l.address)).toEqual(["C1", "C2"]);
    expect(r.lookalikes[0].words).toBe("Stopped: it trended");
    expect(r.lookalikes[0].end).toBe("no figure");
  });
  test("unknown status codes never show free text", () => {
    expect(m.coinResult(rows, "T9", AFTER)!.words).toBe("Not enough data");
    expect(m.coinResult(rows, "nope", AFTER)).toBeNull();
    expect(m.coinResult(undefined, "T1", AFTER)).toBeNull();
    // Second lock: nothing shows before the 15 Dec 01:15 UTC count, whatever the rows say.
    expect(m.coinResult(rows, "T1", AFTER - 1)).toBeNull();
    expect(m.coinResult(rows, "T1", NOW)).toBeNull();
  });
  test("the clock gives time only", () => {
    const t0 = "2026-12-16T00:00:00Z";
    expect(m.resultClock(t0, Date.parse("2026-12-16T02:00:00Z"))).toBe("Result in about 72 hours.");
    expect(m.resultClock(t0, Date.parse("2026-12-19T01:30:00Z"))).toBe("Result in under an hour.");
    expect(m.resultClock(t0, Date.parse("2026-12-20T00:00:00Z"))).toContain("due now");
    expect(m.resultClock("2026-12-10T00:00:00Z", Date.parse("2026-12-13T00:00:00Z"), 1)).toContain("after the 15 Dec count");
  });
  test("scoreboard labels follow rolling rules item 13", () => {
    const base = { day: "2026-12-20", comparable_sets: 12, trending_share: 0.5, control_share: 0.25, ci_low: -0.1, ci_high: 0.6, data_quality_limited: false, checks: [] };
    expect(m.scoreboardView({ ...base, label: "too_early", next_check_sets: 74 }, AFTER)!.label).toContain("Too early");
    expect(m.scoreboardView({ ...base, label: "early_read", next_check_sets: 111 }, AFTER)!.label).toContain("next fixed check comes at 111");
    const a = m.scoreboardView({ ...base, label: "answer", answer: "more_often", answer_check: 1 }, AFTER)!;
    expect(a.label).toContain("fixed check 1 (74 comparisons)");
    expect(a.label).toContain("more often");
    expect(m.scoreboardView({ ...base, label: "no_difference_shown" }, AFTER)!.label).toContain("No difference shown");
    expect(m.scoreboardView({ ...base, label: "early_read" }, AFTER)!.head).toContain("50.0%");
    expect(m.scoreboardView(null, AFTER)).toBeNull();
    expect(m.scoreboardView({ ...base, label: "early_read" }, AFTER - 1)).toBeNull();
  });
  test("window-2 coins stay out of the window-1 progress", () => {
    const w1 = m.poolView(row({ t0: "2026-12-10T10:00:00Z" }), NOW);
    const w2 = m.poolView(row({ t0: "2026-12-16T10:00:00Z", pool_address: "W2" }), NOW);
    expect(m.studyProgress([w1, w2], NOW).coins).toBe(1);
  });
});

describe("missed count (amendment of 7 Dec, item 4)", () => {
  const before = Date.parse("2026-12-15T05:59:59Z");
  const after = Date.parse("2026-12-15T06:00:00Z");
  test("pending only after 06:00 UTC and only with an empty result", () => {
    expect(m.countMissed(before, [])).toBe(false);
    expect(m.countMissed(after, [])).toBe(true);
    expect(m.countMissed(after, [{ label: "x" }])).toBe(false);
    expect(m.countMissed(after, null)).toBe(false);
    expect(m.countMissed(after, undefined)).toBe(false);
  });
  test("the pending words name no outcome", () => {
    const words = `${m.PENDING_SEAL} ${m.PENDING_WHY}`.toLowerCase();
    for (const w of ["drained", "more often", "less often", "difference", "%"]) expect(words.includes(w)).toBe(false);
  });
});
