// One run of the collector, end to end, against the LOCAL database as the writer
// account, with a made-up CoinGecko. Synthetic data only; no network.
// Needs the local stack freshly reset: see supabase/README.md.
import { SQL } from "bun";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drawOrder } from "../supabase/functions/collector/core/match";
import { runTick } from "../supabase/functions/collector/core/tick";

const LOCAL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"; // the CLI's local default
const owner = new SQL(LOCAL, { max: 1 });
// PG_DRIVER=<path to postgres.js> runs the writer through the driver the function uses.
const writer: any = process.env.PG_DRIVER
  ? (await import(process.env.PG_DRIVER)).default(LOCAL, { max: 1, prepare: false, onnotice: () => {} })
  : new SQL(LOCAL, { max: 1 });

type World = { lists: string[]; failPage?: string; failPools?: boolean; failTokens?: boolean; names?: Record<string, string>;
  candidates?: string[]; failMega?: boolean; totals?: Record<string, string>; bases?: Record<string, string>;
  failFor?: string; dexes?: Record<string, string>; endless?: string; pageCost?: number;
};
const world: World = { lists: [] };
const created: Record<string, string> = {
  OLDPOOL: "2026-12-08T09:00:00Z",
  MAJORPOOL: "2026-12-08T09:00:00Z",
  NEWPOOL: "2026-12-08T10:05:00Z",
  LATEPOOL: "2026-12-08T10:06:00Z",
  BRAKEPOOL: "2026-12-08T10:07:00Z",
};
const base = (p: string) =>
  p === "MAJORPOOL" ? "So11111111111111111111111111111111111111112" : world.bases?.[p] ?? `${p}TOKEN`;
let megaQueries: Record<string, string>[] = [];
const poolItem = (p: string) => ({
  attributes: {
    address: p, name: world.names?.[p] ?? `${p} / SOL`, pool_created_at: created[p], reserve_in_usd: "1000",
    base_token_liquidity_usd: "450", quote_token_liquidity_usd: "550",
    base_token_balance: "1", quote_token_balance: "2",
  },
  relationships: {
    base_token: { data: { id: `solana_${base(p)}` } },
    quote_token: { data: { id: "solana_So11111111111111111111111111111111111111112" } },
    dex: { data: { id: world.dexes?.[p] ?? "dexx" } },
  },
});

let calls: string[] = [];
let timeLeft = 0;
async function fakeFetch(url: string): Promise<Response> {
  const u = new URL(url);
  const path = u.pathname.replace("/api/v3", "");
  calls.push(path);
  const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status });
  if (path === "/key") return json({ monthly_call_credit: 500000, current_remaining_monthly_calls: 400000 });
  if (path.endsWith("/trending_pools")) {
    const page = `${u.searchParams.get("duration")}:${u.searchParams.get("page")}`;
    if (world.failPage === page) return json({}, 400);
    return json({ data: page.endsWith(":1") ? world.lists.map(poolItem) : [] });
  }
  if (path === "/onchain/pools/megafilter") {
    megaQueries.push(Object.fromEntries(u.searchParams));
    timeLeft -= world.pageCost ?? 0;
    if (world.endless && u.searchParams.get("dexes") === world.endless) return json({ data: [poolItem("ENDLESS")] });
    if (world.failMega) return json({}, 400);
    return json({ data: u.searchParams.get("page") === "1" ? (world.candidates ?? []).map(poolItem) : [] });
  }
  const addresses = path.split("/multi/")[1].split(",");
  if (world.failFor && addresses.includes(world.failFor)) return json({}, 400);
  if (path.includes("/pools/")) {
    if (world.failPools) return json({}, 400);
    return json({ data: addresses.map(poolItem) });
  }
  if (world.failTokens) return json({}, 400);
  return json({ data: addresses.map((a) => ({ attributes: { address: a, total_reserve_in_usd: world.totals?.[a] ?? "500" } })) });
}

const run = (iso: string, remaining = 100_000) => {
  calls = [];
  timeLeft = remaining;
  return runTick({
    db: writer, apiKey: "SYNTHETIC", fetch: fakeFetch, sleep: async () => {},
    now: () => new Date(iso), remainingMs: () => timeLeft, log: () => {},
  });
};
const one = async (query: Promise<any[]>) => (await query)[0];
// The driver returns its own array type; compare plain copies.
const all = async (query: Promise<any[]>) => [...await query].map((r) => ({ ...r }));

beforeAll(async () => {
  await owner`grant collector_writer to postgres with set true`;
  await writer`set role collector_writer`;
  await owner`update collector.arming set armed_at = now()`;
});
afterAll(async () => {
  await owner.end();
  await writer.end();
});

describe("a day in synthetic time", () => {
  test("first full sweep records S and enrols the eligible pool", async () => {
    world.lists = ["OLDPOOL", "MAJORPOOL"];
    const r = await run("2026-12-08T10:00:05Z");
    expect(r).toMatchObject({ status: "ok", kind: "scheduled", pagesOk: 15, enrolled: 1 });
    expect(calls.filter((c) => c.endsWith("/trending_pools")).length).toBe(15);
    expect(await one(owner`select s_run_id from collector.arming`)).toMatchObject({ s_run_id: "2026-12-08T10:00:05Z" });
    expect(await all(owner`select pool, state, reason from collector.first_seen order by pool`)).toEqual([
      { pool: "MAJORPOOL", state: "dropped", reason: "major_pair" },
      { pool: "OLDPOOL", state: "enrolled", reason: null },
    ]);
    expect(await one(owner`select grp, l0::text, w::numeric(4,2)::text as w from collector.events`))
      .toMatchObject({ grp: "outside", l0: "1000", w: "0.90" });
    expect((await one(owner`select count(*)::int as n from collector.checks`)).n).toBe(5);
  });

  test("every answer is stored and every try counted", async () => {
    const stored = await one(owner`select count(*)::int as n, count(*) filter (where url like '%api_key%')::int as keyed from collector.raw_responses`);
    expect(stored.n).toBe(18); // /key, 15 pages, pools, tokens
    expect(stored.keyed).toBe(0);
    expect((await one(owner`select used from collector.call_budget`)).used).toBe(18);
  });

  test("a pool created after S joins the main group; the board shows it", async () => {
    world.lists = ["OLDPOOL", "NEWPOOL"];
    expect(await run("2026-12-08T10:15:05Z")).toMatchObject({ enrolled: 1 });
    expect(calls).not.toContain("/key");
    expect(await all(owner`select pool_address, group_label from public.board_v order by pool_address`)).toEqual([
      { pool_address: "NEWPOOL", group_label: "Main group" },
      { pool_address: "OLDPOOL", group_label: "Outside main group" },
    ]);
  });

  test("the 1h check is read when due", async () => {
    expect(await run("2026-12-08T11:00:05Z")).toMatchObject({ checksRead: 1, checksMissed: 0 });
    expect(await one(owner`select chk_1h_state from public.board_v where pool_address = 'OLDPOOL'`))
      .toMatchObject({ chk_1h_state: "read" });
  });

  test("a failed request leaves the check waiting, and the next run takes it", async () => {
    world.failPools = true;
    expect(await run("2026-12-08T11:15:05Z")).toMatchObject({ status: "partial", checksRead: 0 });
    expect(await one(owner`select state, attempts from collector.checks c join collector.events e using (event_id)
      where e.pool = 'NEWPOOL' and offset_h = 1`)).toMatchObject({ state: "pending", attempts: 1 });
    world.failPools = false;
    expect(await run("2026-12-08T11:30:05Z")).toMatchObject({ status: "ok", checksRead: 1 });
  });

  test("a failed list page makes no new events", async () => {
    world.lists = ["LATEPOOL"];
    world.failPage = "6h:3";
    expect(await run("2026-12-08T11:45:05Z")).toMatchObject({ status: "partial", pagesOk: 14, enrolled: 0 });
    expect((await owner`select 1 from collector.first_seen where pool = 'LATEPOOL'`).length).toBe(0);
    world.failPage = undefined;
  });

  test("a second run while one holds the lock does nothing at all", async () => {
    await owner`update collector.run_lock set holder = 'other', lease_until = now() + interval '1 minute'`;
    expect(await run("2026-12-08T12:00:05Z")).toMatchObject({ status: "busy" });
    expect(calls).toEqual([]);
    await owner`update collector.run_lock set lease_until = '-infinity'`;
  });

  test("a check past its hour is recorded as missed, loudly", async () => {
    world.lists = [];
    const r = await run("2026-12-08T17:30:05Z"); // both 6h checks are over 60 minutes past due
    expect(r).toMatchObject({ checksMissed: 2 });
    expect((await owner`select 1 from collector.alerts where code = 'check_missed' and severity = 'high'`).length).toBe(1);
    expect(await one(owner`select chk_6h_state from public.board_v where pool_address = 'NEWPOOL'`))
      .toMatchObject({ chk_6h_state: "missed (request failed)" });
  });

  test("at 15,000 calls a new pool is skipped for good, checks continue", async () => {
    await owner`update collector.call_budget set used = 15000`;
    world.lists = ["BRAKEPOOL"];
    expect(await run("2026-12-09T10:00:05Z")).toMatchObject({ enrolled: 0, brake: 1, checksRead: 1 });
    await owner`update collector.call_budget set used = 0`;
    expect(await run("2026-12-09T10:15:05Z")).toMatchObject({ enrolled: 0, brake: 0 });
    expect(await one(owner`select state, reason from collector.first_seen where pool = 'BRAKEPOOL'`))
      .toMatchObject({ state: "skipped", reason: "brake" });
  });

  test("at 20,000 nothing leaves and the run says so", async () => {
    await owner`update collector.call_budget set used = 20000`;
    const r = await run("2026-12-09T10:30:05Z");
    expect(calls).toEqual([]);
    expect(r).toMatchObject({ status: "partial", pagesOk: 0 });
    expect((await owner`select 1 from collector.alerts where code = 'brake_level_2'`).length).toBe(1);
  });

  test("stored bodies match their hash", async () => {
    const [row] = await owner`select sha256, body_gz from collector.raw_responses order by id limit 1`;
    const body = Bun.gunzipSync(new Uint8Array(row.body_gz));
    expect(new Bun.CryptoHasher("sha256").update(body).digest("hex")).toBe(row.sha256);
  });

  test("a hostile pool name does not stop the run", async () => {
    await owner`update collector.call_budget set used = 0`;
    created.EVILPOOL = "2026-12-09T10:00:00Z";
    world.names = { EVILPOOL: "BAD\u0000\ud800NAME" };
    world.lists = ["EVILPOOL"];
    expect(await run("2026-12-09T11:00:05Z")).toMatchObject({ pagesOk: 15, enrolled: 1 });
    world.names = {};
  });

  test("a failed entry reading is retried, but never on an incomplete sweep, then dropped", async () => {
    created.RETRYPOOL = "2026-12-09T11:00:00Z";
    world.lists = ["RETRYPOOL"];
    world.failTokens = true; // pool call fine, token call fails
    expect(await run("2026-12-09T11:15:05Z")).toMatchObject({ status: "partial", enrolled: 0 });
    world.failTokens = false;
    world.failPage = "1h:5";
    expect(await run("2026-12-09T11:30:05Z")).toMatchObject({ enrolled: 0 });
    world.failPage = "1h:5";
    expect(await run("2026-12-09T12:30:05Z")).toMatchObject({ enrolled: 0 });
    world.failPage = undefined;
    expect(await one(owner`select state, reason from collector.first_seen where pool = 'RETRYPOOL'`))
      .toMatchObject({ state: "dropped", reason: "no_entry_reading" });
  });

  test("with no time left, checks are neither asked nor counted as tried", async () => {
    world.lists = [];
    const waiting = () => one(owner`select count(*)::int as n, coalesce(sum(attempts), 0)::int as tried
      from collector.checks where state = 'pending' and due_at <= '2026-12-10T10:00:05Z'`);
    const before = await waiting();
    expect(before.n).toBeGreaterThan(0);
    expect(await run("2026-12-10T10:00:05Z", 30_000)).toMatchObject({ status: "partial", checksRead: 0 });
    expect((await waiting()).tried).toBe(before.tried);
    expect((await owner`select 1 from collector.alerts where code = 'checks_not_asked'`).length).toBeGreaterThan(0);
  });

  test("due checks are asked before the sweep", async () => {
    await run("2026-12-10T10:15:05Z");
    const first = calls.findIndex((c) => c.includes("/pools/multi/"));
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(calls.findIndex((c) => c.endsWith("/trending_pools")));
  });

  test("after a 20,000 stop, a braked run skips new pools even on an incomplete sweep", async () => {
    await owner`insert into collector.call_budget (utc_day, used, stopped)
      values ((now() at time zone 'utc')::date - 1, 20000, true) on conflict (utc_day) do update set stopped = true, restart_run_id = null`;
    await owner`update collector.call_budget set used = 0, stopped = false where utc_day = (now() at time zone 'utc')::date`;
    created.AFTERPOOL = "2026-12-10T10:00:00Z";
    world.lists = ["AFTERPOOL"];
    world.failPage = "6h:1";
    expect(await run("2026-12-10T10:30:05Z")).toMatchObject({ brake: 1, enrolled: 0 });
    world.failPage = undefined;
    expect(await run("2026-12-10T10:45:05Z")).toMatchObject({ brake: 0, enrolled: 0 });
    expect(await one(owner`select state from collector.first_seen where pool = 'AFTERPOOL'`)).toMatchObject({ state: "skipped" });
  });

  test("a main-group pool gets lookalikes, drawn in the registered order", async () => {
    for (const p of ["HOSTPOOL", "CANDA", "CANDB", "CANDC", "CANDD", "CANDG", "CANDH"]) created[p] = "2026-12-10T10:50:00Z";
    created.OLDCAND = "2026-12-08T09:00:00Z"; // before S
    world.lists = ["HOSTPOOL"];
    world.candidates = ["CANDA", "CANDB", "CANDC", "CANDD", "CANDG", "CANDH", "OLDCAND", "NEWPOOL", "HOSTPOOL"];
    // w = 450/900 = 0.5 (relaxed list only) for the first two drawn
    world.totals = { CANDCTOKEN: "900", CANDBTOKEN: "900" };
    megaQueries = [];
    expect(await run("2026-12-10T11:00:05Z")).toMatchObject({ enrolled: 1, selected: 1 });
    expect(megaQueries[0]).toMatchObject({
      networks: "solana", dexes: "dexx", sort: "pool_created_at_desc",
      pool_created_hour_min: "0", pool_created_hour_max: "1", reserve_in_usd_min: "0", reserve_in_usd_max: "10000",
    });
    const [event] = await owner`select event_id, selection_status, candidates_sha256, selection_record::text as record
      from collector.events where pool = 'HOSTPOOL'`;
    expect(event.selection_status).toBe("done");
    expect(event.candidates_sha256).toMatch(/^[0-9a-f]{64}$/);
    const record = JSON.parse(event.record);
    // sha256sum order: C B H A D G. The walk stops at D, when both lists are full.
    expect(record).toMatchObject({ found: 9, after: 6, examined: 5, rejected: { created_before_s: 1, seen_on_a_list: 2 } });
    expect(await drawOrder(event.event_id, ["CANDA", "CANDB", "CANDC", "CANDD", "CANDG", "CANDH"]))
      .toEqual(["CANDC", "CANDB", "CANDH", "CANDA", "CANDD", "CANDG"]);
    const picked = async (list: string) => (await all(owner`select pool from collector.controls
      where event_id = ${event.event_id} and list = ${list}`)).map((r) => r.pool).sort();
    expect(await picked("primary")).toEqual(["CANDA", "CANDD", "CANDH"]);
    expect(await picked("relaxed")).toEqual(["CANDB", "CANDC", "CANDH"]);
    expect(await one(owner`select control_count from public.board_v where pool_address = 'HOSTPOOL'`))
      .toMatchObject({ control_count: 3 });
    const [checks] = await owner`select count(*)::int as n, count(distinct pool)::int as pools
      from collector.checks where event_id = ${event.event_id} and subject_kind = 'control'`;
    expect(checks.n).toBe(checks.pools * 5);
  });

  test("a lookalike is censored when it, or its token, shows up on a list", async () => {
    created.OTHERPOOL = "2026-12-10T10:55:00Z";
    world.bases = { OTHERPOOL: "CANDHTOKEN" }; // another pool of a lookalike's token
    world.lists = ["CANDA", "OTHERPOOL"];
    world.candidates = [];
    await run("2026-12-10T11:15:05Z");
    const censored = await all(owner`select distinct pool, censored_run_id from collector.controls
      where censored_run_id is not null order by pool`);
    expect(censored).toEqual([
      { pool: "CANDA", censored_run_id: "2026-12-10T11:15:05Z" },
      { pool: "CANDH", censored_run_id: "2026-12-10T11:15:05Z" },
    ]);
  });

  test("lookalikes are checked on the trending pool's own clock", async () => {
    world.lists = [];
    await run("2026-12-10T12:00:05Z");
    const [row] = await owner`select count(*) filter (where state = 'read')::int as read, count(*)::int as n
      from collector.checks c join collector.events e using (event_id)
      where e.pool = 'HOSTPOOL' and c.subject_kind = 'control' and c.offset_h = 1`;
    expect(row.read).toBe(row.n);
    expect(row.n).toBeGreaterThanOrEqual(3);
  });

  test("a failed search is repeated once, then given up", async () => {
    for (const p of ["HOSTTWO", "HOSTTHREE", "CANDE"]) created[p] = "2026-12-10T12:10:00Z";
    world.lists = ["HOSTTWO"];
    world.failMega = true;
    expect(await run("2026-12-10T12:15:05Z")).toMatchObject({ enrolled: 1, selected: 0 });
    expect(await one(owner`select selection_status from collector.events where pool = 'HOSTTWO'`))
      .toMatchObject({ selection_status: "repeat_due" });
    world.failMega = false;
    world.candidates = ["CANDE"];
    expect(await run("2026-12-10T12:30:05Z")).toMatchObject({ selected: 1 });
    expect(await one(owner`select selection_status, selection_run_id from collector.events where pool = 'HOSTTWO'`))
      .toMatchObject({ selection_status: "done", selection_run_id: "2026-12-10T12:30:05Z" });
    // the repeat's lookalike is checked on the trending pool's own clock (item 18)
    expect(await one(owner`select (c.due_at = e.t0 + interval '1 hour') as grid from collector.checks c
      join collector.events e using (event_id) where c.pool = 'CANDE' and c.offset_h = 1`)).toMatchObject({ grid: true });

    world.lists = ["HOSTTHREE"];
    world.failMega = true;
    await run("2026-12-10T12:45:05Z");
    await run("2026-12-10T13:00:05Z");
    expect(await one(owner`select selection_status, selection_reason from collector.events where pool = 'HOSTTHREE'`))
      .toMatchObject({ selection_status: "none", selection_reason: "failed" });
    world.failMega = false;
  });

  test("a lookalike whose token is already on a list is censored by the run that picks it", async () => {
    created.HOSTFOUR = "2026-12-10T13:10:00Z";
    created.CANDX = "2026-12-10T13:10:00Z";
    created.SIBLING = "2026-12-01T00:00:00Z"; // too old to be enrolled itself
    world.bases = { SIBLING: "CANDXTOKEN" };
    world.lists = ["HOSTFOUR", "SIBLING"];
    world.candidates = ["CANDX"];
    expect(await run("2026-12-10T13:15:05Z")).toMatchObject({ selected: 1 });
    expect(await one(owner`select censored_run_id from collector.controls where pool = 'CANDX' limit 1`))
      .toMatchObject({ censored_run_id: "2026-12-10T13:15:05Z" });
  });

  test("two pools in one cell read it once", async () => {
    for (const p of ["TWINA", "TWINB"]) created[p] = "2026-12-10T13:20:00Z";
    world.lists = ["TWINA", "TWINB"];
    world.candidates = [];
    megaQueries = [];
    expect(await run("2026-12-10T13:30:05Z")).toMatchObject({ enrolled: 2, selected: 2 });
    expect(megaQueries.length).toBe(1); // one cell, first page empty
  });

  test("a trending token still waiting for its reading is never a lookalike", async () => {
    created.HOSTFIVE = "2026-12-10T13:40:00Z";
    created.CANDS = "2026-12-10T13:40:00Z";
    world.lists = ["HOSTFIVE"];
    world.failMega = true;
    await run("2026-12-10T13:45:05Z");
    await owner`insert into collector.first_seen (kind, pool, seen_run_id, rank, first_seen_at, state, listed)
      values ('scheduled', 'PENDPOOL', '2026-12-10T13:45:05Z', 5, '2026-12-10T13:45:05Z', 'pending',
        '{"baseToken":"CANDSTOKEN","quoteToken":null}'::jsonb)`;
    world.failMega = false;
    world.failFor = "PENDPOOL";
    world.lists = [];
    world.candidates = ["CANDS"];
    expect(await run("2026-12-10T14:00:05Z")).toMatchObject({ selected: 1 });
    expect((await owner`select 1 from collector.controls where pool = 'CANDS'`).length).toBe(0);
    world.failFor = undefined;
  });

  test("a repeat is only for the very next run, and a braked run ends it", async () => {
    created.HOSTSIX = "2026-12-10T14:10:00Z";
    world.lists = ["HOSTSIX"];
    world.failMega = true;
    await run("2026-12-10T14:15:05Z");
    await owner`insert into collector.runs (run_id, slot, kind, status)
      values ('2026-12-10T14:30:05Z', '2026-12-10T14:30:00Z', 'scheduled', 'killed')`;
    world.failMega = false;
    world.lists = [];
    await run("2026-12-10T14:45:05Z");
    expect(await one(owner`select selection_status, selection_reason from collector.events where pool = 'HOSTSIX'`))
      .toMatchObject({ selection_status: "none", selection_reason: "repeat_missed" });

    created.HOSTSEVEN = "2026-12-10T14:50:00Z";
    world.lists = ["HOSTSEVEN"];
    world.failMega = true;
    await run("2026-12-10T15:00:05Z");
    world.failMega = false;
    await owner`update collector.call_budget set used = 15000 where utc_day = (now() at time zone 'utc')::date`;
    await run("2026-12-10T15:15:05Z");
    expect(await one(owner`select selection_status, selection_reason from collector.events where pool = 'HOSTSEVEN'`))
      .toMatchObject({ selection_status: "none", selection_reason: "brake" });
    await owner`update collector.call_budget set used = 0 where utc_day = (now() at time zone 'utc')::date`;
  });

  test("a search cut off by time goes to the back, so small ones are not starved", async () => {
    for (const p of ["BIGHOST", "SMALLHOST", "ENDLESS"]) created[p] = "2026-12-10T15:20:00Z";
    world.dexes = { BIGHOST: "bigdex" };
    world.endless = "bigdex";
    world.pageCost = 20_000; // 100 s allow three pages, then the 45 s floor stops the search
    world.lists = ["BIGHOST", "SMALLHOST"];
    world.candidates = [];
    expect(await run("2026-12-10T15:30:05Z")).toMatchObject({ enrolled: 2, selected: 0 });
    const state = (pool: string) =>
      one(owner`select selection_status, selection_reason from collector.events where pool = ${pool}`);
    expect(await state("BIGHOST")).toMatchObject({ selection_status: "repeat_due", selection_reason: "cut_off" });
    expect(await state("SMALLHOST")).toMatchObject({ selection_status: "repeat_due", selection_reason: "not_asked" });
    world.lists = [];
    expect(await run("2026-12-10T15:45:05Z")).toMatchObject({ selected: 1 });
    expect(await state("SMALLHOST")).toMatchObject({ selection_status: "done" });
    expect(await state("BIGHOST")).toMatchObject({ selection_status: "none", selection_reason: "cut_off" });
    world.endless = undefined;
    world.pageCost = 0;
  });

  test("a search that needs more than 200 pages ends at once, under its own reason", async () => {
    created.HUGEHOST = "2026-12-10T15:48:00Z";
    world.dexes = { HUGEHOST: "hugedex" };
    world.endless = "hugedex";
    world.lists = ["HUGEHOST"];
    megaQueries = [];
    expect(await run("2026-12-10T16:00:05Z")).toMatchObject({ enrolled: 1, selected: 0 });
    expect(megaQueries.length).toBe(200);
    expect(await one(owner`select selection_status, selection_reason from collector.events where pool = 'HUGEHOST'`))
      .toMatchObject({ selection_status: "none", selection_reason: "page_limit" });
    world.endless = undefined;
  });

  test("an address that carries the key is never stored", async () => {
    created.XSYNTHETICX = "2026-12-10T15:50:00Z";
    world.lists = ["XSYNTHETICX"];
    await run("2026-12-10T16:15:05Z");
    expect((await owner`select 1 from collector.raw_responses where url like '%SYNTHETIC%'`).length).toBe(0);
    expect((await owner`select 1 from collector.alerts where code = 'key_in_url'`).length).toBeGreaterThan(0);
  });

  test("a probe run exercises the search without touching the study", async () => {
    // Put S after the pool and its candidate: only the probe rule lets them through.
    await owner`alter table collector.arming disable trigger s_once`;
    await owner`update collector.arming set armed_at = null, s_at = '2026-12-11T00:00:00Z'`;
    for (const p of ["PROBEPOOL", "CANDP"]) created[p] = "2026-12-10T15:20:00Z";
    world.lists = ["PROBEPOOL"];
    world.candidates = ["CANDP"];
    expect(await run("2026-12-10T16:30:05Z")).toMatchObject({ kind: "probe", enrolled: 1, selected: 1 });
    expect((await owner`select 1 from collector.controls where pool = 'CANDP'`).length).toBeGreaterThan(0);
    expect((await owner`select 1 from public.board_v where pool_address = 'PROBEPOOL'`).length).toBe(0);
    await owner`alter table collector.arming enable always trigger s_once`;
  });

  test("a number the collector cannot accept raises a serious alert", async () => {
    created.BADNUMPOOL = "2026-12-10T16:20:00Z";
    world.lists = ["BADNUMPOOL"];
    world.totals = { BADNUMPOOLTOKEN: "-5" };
    await run("2026-12-10T16:45:05Z");
    expect((await owner`select 1 from collector.alerts where code = 'rejected_number' and severity = 'high'`).length).toBe(1);
    world.totals = undefined;
  });
});

describe("rolling rules v1: the gap, window 2 and the window-1 freeze", () => {
  test("a pool first seen between the windows is never enrolled", async () => {
    await owner`update collector.arming set armed_at = now()`; // back to scheduled runs after the probe test
    created.GAPPOOL = "2026-12-13T09:00:00Z";
    world.lists = ["GAPPOOL"];
    world.candidates = [];
    expect(await run("2026-12-13T10:00:05Z")).toMatchObject({ kind: "scheduled" });
    expect(await one(owner`select count(*)::int as n from collector.events where pool = 'GAPPOOL'`)).toEqual({ n: 0 });
  });

  test("after 15 Dec 01:00 a listing never censors a window-1 lookalike; window 2 enrols from 01:15", async () => {
    const free = await one(owner`select c.pool from collector.controls c join collector.events e using (event_id)
      where c.censored_run_id is null and c.selection_run_id is not null and e.kind = 'scheduled'
        and e.t0 <= '2026-12-11T23:59:59Z' order by c.pool limit 1`);
    expect(free).toBeDefined();
    created.W2POOL = "2026-12-15T00:30:00Z";
    world.lists = [free.pool, "W2POOL"];
    world.candidates = [];
    expect(await run("2026-12-15T01:15:05Z")).toMatchObject({ kind: "scheduled" });
    expect(await one(owner`select count(*)::int as n from collector.controls
      where pool = ${free.pool} and censored_run_id is not null`)).toEqual({ n: 0 });
    const ev = await one(owner`select t0 from collector.events where pool = 'W2POOL' and kind = 'scheduled'`);
    expect(new Date(ev.t0).toISOString()).toBe("2026-12-15T01:15:05.000Z");
  });
});
