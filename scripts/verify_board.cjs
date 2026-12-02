// Browser checks for the live board. Tools are NOT repo dependencies: install them in a temp dir
//   (npm i playwright-core @axe-core/playwright axe-core) and run:
//   NODE_PATH=<tmp>/node_modules node scripts/verify_board.cjs http://127.0.0.1:8000
// Uses the system Chrome. Writes screenshots/ (gitignored). Prints one JSON summary.
const { chromium } = require("playwright-core");
const AxeBuilder = require("@axe-core/playwright").default;
const fs = require("fs");
const BASE = process.argv[2] || "http://127.0.0.1:8000";
const VIEWS = [[360, 800], [375, 812], [768, 1024], [1280, 800]];
fs.mkdirSync("screenshots", { recursive: true });

async function load(browser, w, h, route) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const log = { console: [], failed: [], requests: 0 };
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) log.console.push(m.type() + ": " + m.text().slice(0, 160)); });
  page.on("pageerror", (e) => log.console.push("pageerror: " + String(e).slice(0, 160)));
  page.on("requestfailed", (r) => log.failed.push(r.url() + " " + (r.failure() || {}).errorText));
  page.on("response", (r) => { log.requests++; if (r.status() >= 400) log.failed.push(r.url() + " HTTP " + r.status()); });
  if (route) await page.route("**/data/board.json", route);
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  return { ctx, page, log };
}

async function layout(page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const over = [];
    document.querySelectorAll("body *").forEach((e) => {
      const r = e.getBoundingClientRect();
      if (r.width && (r.right > vw + 0.5 || r.left < -0.5)) over.push(e.tagName + "." + e.className);
    });
    return { sideways: document.documentElement.scrollWidth > vw, scrollWidth: document.documentElement.scrollWidth, clientWidth: vw, overflowing: over.slice(0, 5),
             minFont: Math.min(...[...document.querySelectorAll("body *")].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize))) };
  });
}
async function axe(page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const by = {};
  r.violations.forEach((v) => (by[v.impact] = (by[v.impact] || 0) + 1));
  return { violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), byImpact: by, passes: r.passes.length, incomplete: r.incomplete.map((v) => v.id) };
}

(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
  const out = { viewports: {}, states: {}, keyboard: null };
  for (const [w, h] of VIEWS) {
    const { ctx, page, log } = await load(browser, w, h);
    await page.screenshot({ path: `screenshots/board_${w}x${h}.png`, fullPage: false });
    await page.screenshot({ path: `screenshots/board_${w}x${h}_full.png`, fullPage: true });
    out.viewports[`${w}x${h}`] = { rows: await page.locator("li.row").count(), layout: await layout(page), axe: await axe(page), console: log.console, failedRequests: log.failed, requests: log.requests };
    await ctx.close();
  }
  const real = JSON.parse(await (await fetch(BASE + "/data/board.json")).text());
  const states = {
    missing: (r) => r.fulfill({ status: 404, body: "not found" }),
    stale: (r) => { const b = JSON.parse(JSON.stringify(real)); b.snapshot_utc = new Date(Date.now() - 95 * 60000).toISOString().replace(/\.\d+Z$/, "Z"); r.fulfill({ contentType: "application/json", body: JSON.stringify(b) }); },
    empty: (r) => { const b = JSON.parse(JSON.stringify(real)); b.pools = []; b.pool_count = 0; r.fulfill({ contentType: "application/json", body: JSON.stringify(b) }); },
    malformed: (r) => r.fulfill({ contentType: "application/json", body: '{"schema":1,"snapshot_utc":"2026-12-02T21:34:09Z","pools":[{"rank":"x"}' }),
    wrongshape: (r) => r.fulfill({ contentType: "application/json", body: '{"schema":2,"pools":"nope"}' }),
    missingfields: (r) => { const b = JSON.parse(JSON.stringify(real)); const p = b.pools[0]; p.liquidity_usd = null; p.liquidity_display = "—"; p.liquidity_note = "missing in the API response"; p.address = null; b.pools = [p]; r.fulfill({ contentType: "application/json", body: JSON.stringify(b) }); },
    hostilename: (r) => { const b = JSON.parse(JSON.stringify(real)); b.pools = [b.pools[0]]; b.pools[0].name = '<img src=x onerror=alert(1)> ‮reversed ' + "Z".repeat(80); r.fulfill({ contentType: "application/json", body: JSON.stringify(b) }); },
  };
  for (const [name, route] of Object.entries(states)) {
    const { ctx, page, log } = await load(browser, 375, 812, route);
    await page.screenshot({ path: `screenshots/state_${name}_375.png`, fullPage: true });
    out.states[name] = { text: (await page.locator("#message:visible, #stale:visible").allInnerTexts()).join(" | ").slice(0, 200), staleShown: await page.locator("#stale").isVisible(), rows: await page.locator("li.row").count(),
      injectedImg: await page.locator("img").count(), layout: (({ sideways, overflowing }) => ({ sideways, overflowing }))(await layout(page)), axe: (await axe(page)).byImpact, console: log.console, failedRequests: log.failed };
    await ctx.close();
  }
  { // keyboard-only pass
    const { ctx, page } = await load(browser, 375, 812);
    const seq = []; let lastOk = true;
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press("Tab");
      const f = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return { tag: e.tagName, text: (e.textContent || "").trim().slice(0, 24), outline: cs.outlineStyle + " " + cs.outlineWidth, w: Math.round(r.width), h: Math.round(r.height) }; });
      if (!f) break; seq.push(f);
    }
    out.keyboard = { stops: seq.length, allHaveOutline: seq.every((s) => !s.outline.startsWith("none")), smallTargets: seq.filter((s) => s.h < 44).map((s) => s.text + " " + s.w + "x" + s.h).slice(0, 5), first: seq.slice(0, 3), last: seq.slice(-2) };
    await page.keyboard.press("Tab"); // after the last stop focus should leave the page, not trap
    await ctx.close();
  }
  { // reduced motion + page weight
    const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, reducedMotion: "reduce" });
    const page = await ctx.newPage(); const sizes = {};
    page.on("response", async (r) => { try { const b = await r.body(); sizes[new URL(r.url()).pathname] = { bytes: b.length, enc: r.headers()["content-encoding"] || "none" }; } catch (e) {} });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    out.weight = sizes; out.reducedMotionTransitions = await page.evaluate(() => getComputedStyle(document.querySelector("a")).transitionDuration);
    await ctx.close();
  }
  await browser.close();
  console.log(JSON.stringify(out, null, 1));
})().catch((e) => { console.error("verify failed:", String(e).slice(0, 400)); process.exit(1); });
