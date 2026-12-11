// Lookalike search and censoring (METHODOLOGY L101-L105; amendment items 11 and
// 14-19). Nothing here compares the two arms (item 6).
import {
  ageBin, candidatesHash, drawOrder, emptySets, liquidityBin, offer, type Pick, type Range, readCell,
  SEARCH_PAGE_LIMIT,
} from "./match.ts";
import { type Listed, parseList, type PoolReading } from "./parse.ts";
import { batches, entryDecision, listExclusion } from "./rules.ts";
import { CHECK_HOURS, inEntryWindow, W1_FROZEN_AFTER_RUN, W2_START } from "./schedule.ts";
import type { CgResult } from "./http.ts";
import type { Db } from "./tick.ts";

const WALK_LIMIT = 100;
const WALK_BATCH = 50;
const SEARCH_BUDGET_MS = 45_000;

export type Reading = { pools: Map<string, PoolReading>; tokens: Map<string, string | null> };

export type Search = {
  db: Db;
  kind: string;
  runId: string;
  start: Date;
  studyStart: Date | null;
  brake: 0 | 1;
  remainingMs: () => number;
  get: (path: string, params: Record<string, string | number>) => Promise<CgResult>;
  readPair: (wanted: { pool: string; baseToken: string; quoteToken: string | null }[]) => Promise<
    Reading | "failed" | "not_asked"
  >;
};

type Cell = {
  cell: { items: Listed[]; pages: number; ranges: Range[] } | "failed" | "not_asked" | "cut_off" | "page_limit";
  query: object;
};

/**
 * Item 11: censored by the first run, from the one that picked it, whose lists
 * show it. Looking back over every stored sweep means a killed run loses nothing.
 */
export async function censor(db: Db, kind: string): Promise<void> {
  await db`with hit as (
      select c.event_id, c.pool, min(l.run_id) as run_id
      from collector.controls c
      join collector.events e on e.event_id = c.event_id and e.kind = ${kind}
      join collector.list_entries l on l.run_id >= c.selection_run_id
        and ((l.pool = c.pool and l.duration = '24h' and l.rank <= 40)
          or (l.base_token = c.base_token and l.pool <> c.pool))
      join collector.runs r on r.run_id = l.run_id and r.kind = e.kind
      where c.censored_run_id is null
        -- Window 1 is frozen once its runs were due to stop: later listings never touch it.
        and (e.t0 >= ${W2_START}::timestamptz or l.run_id <= ${W1_FROZEN_AFTER_RUN})
      group by c.event_id, c.pool)
    update collector.controls c set censored_run_id = hit.run_id
    from hit where c.event_id = hit.event_id and c.pool = hit.pool and c.censored_run_id is null`;
}

type Event = {
  event_id: string;
  run_id: string;
  selection_run_id: string | null;
  dex_id: string | null;
  grp: string;
  rank: number;
  t0: string | Date;
  pool_created_at: string | Date;
  l0: string;
  w: string;
};

/**
 * Searches every waiting event, in the order set by the query below. Returns how
 * many searches finished.
 */
export async function selectControls(s: Search): Promise<number> {
  const { db, kind, runId } = s;
  const finishNone = (id: string, reason: string) =>
    db`update collector.events set selection_status = 'none', selection_reason = ${reason} where event_id = ${id}`;

  // A repeat that never got to ask goes first, then this run's events in rank
  // order, then repeats that failed or were cut off: one oversized cell cannot
  // starve the rest.
  const waiting: Event[] = await db`select event_id, run_id, selection_run_id, dex_id, grp, rank, t0, pool_created_at,
      l0::text as l0, w::text as w
    from collector.events where kind = ${kind} and selection_status in ('pending', 'repeat_due')
    order by case when run_id = ${runId} then 1 when selection_reason = 'not_asked' then 0 else 2 end, run_id, rank, pool`;
  const [previous] = await db`select max(run_id) as run_id from collector.runs where kind = ${kind} and run_id < ${runId}`;
  const cells = new Map<string, Cell>(); // pools sharing a cell read it once (L75)

  let done = 0;
  for (const event of waiting) {
    const repeat = event.run_id !== runId;
    if (s.brake) await finishNone(event.event_id, "brake");
    else if (!inEntryWindow(s.start)) await finishNone(event.event_id, "outside_window");
    else if (event.grp !== "main") await finishNone(event.event_id, "created_before_s");
    else if (Number(event.w) < 0.5) await finishNone(event.event_id, "w_below_0.5");
    else if (repeat && event.selection_run_id) await finishNone(event.event_id, "repeat_interrupted");
    else if (repeat && event.run_id !== previous?.run_id) await finishNone(event.event_id, "repeat_missed");
    else {
      // Marked before asking: a killed repeat is not repeated again (item 18).
      if (repeat) await db`update collector.events set selection_run_id = ${runId} where event_id = ${event.event_id}`;
      const outcome = await searchOne(s, event, cells);
      if (outcome === "done") done++;
      // A repeat would read the same 200 pages again.
      else if (repeat || outcome === "page_limit") await finishNone(event.event_id, outcome);
      else {
        await db`update collector.events set selection_status = 'repeat_due', selection_reason = ${outcome}
          where event_id = ${event.event_id}`;
      }
    }
  }
  return done;
}

type Chosen = Pick & { listed: Listed; l0: string; t0: string; baseLiquidity: string };

async function readCellFor(s: Search, dex: string, range: Range, l0: string): Promise<Cell> {
  const liquidity = liquidityBin(l0);
  const query = {
    networks: "solana",
    dexes: dex,
    reserve_in_usd_min: liquidity.min,
    ...(liquidity.max === null ? {} : { reserve_in_usd_max: liquidity.max }),
    sort: "pool_created_at_desc",
    include: "base_token,quote_token,dex",
  };
  let outOfTime = false;
  let asked = 0;
  const budget = { left: SEARCH_PAGE_LIMIT };
  const cell = await readCell<Listed>(range, async ([lo, hi], page) => {
    if (s.remainingMs() < SEARCH_BUDGET_MS) {
      outOfTime = true;
      return null;
    }
    asked++;
    const res = await s.get("/onchain/pools/megafilter", { ...query, pool_created_hour_min: lo, pool_created_hour_max: hi, page });
    if (!res.ok) {
      if (!res.attempts) {
        outOfTime = true;
        asked--;
      }
      return null;
    }
    try {
      return parseList(res.body);
    } catch {
      return null;
    }
  }, budget);
  const why = budget.left < 0 ? "page_limit" : !outOfTime ? "failed" : asked ? "cut_off" : "not_asked";
  return { cell: cell ?? why, query };
}

async function searchOne(
  s: Search,
  event: Event,
  cells: Map<string, Cell>,
): Promise<"done" | "failed" | "not_asked" | "cut_off" | "page_limit" | "no_dex"> {
  const { db, kind, runId, studyStart } = s;
  if (!event.dex_id) return "no_dex";
  if (!studyStart || s.remainingMs() < SEARCH_BUDGET_MS) return "not_asked";

  const age = (new Date(event.t0).getTime() - new Date(event.pool_created_at).getTime()) / 1000;
  const range = ageBin(age);
  const key = `${event.dex_id}|${range}|${liquidityBin(event.l0).min}`;
  let read = cells.get(key);
  if (!read) {
    read = await readCellFor(s, event.dex_id, range, event.l0);
    cells.set(key, read);
  }
  const { cell, query } = read;
  if (typeof cell === "string") return cell;

  // Exclusions (L102, item 15).
  const found = new Map(cell.items.map((p) => [p.pool, p]));
  const rejected: Record<string, number> = {};
  const reject = (reason: string) => (rejected[reason] = (rejected[reason] ?? 0) + 1);
  const pools = JSON.stringify([...found.keys()]);
  const tokens = JSON.stringify([...found.values()].map((p) => p.baseToken));
  const column = async (query: PromiseLike<{ v: string }[]>) => new Set((await query).map((r) => r.v));
  const listedBefore = await column(db`select distinct l.pool as v from collector.list_entries l
    join collector.runs r on r.run_id = l.run_id and r.kind = ${kind}
    where l.pool in (select json_array_elements_text(${pools}::text::json))`);
  // Followed trending pools, and those still waiting for their entry reading.
  const trendingTokens = await column(db`select v from (
      select base_token as v from collector.events where kind = ${kind}
      union select listed ->> 'baseToken' from collector.first_seen where kind = ${kind} and state = 'pending') t
    where v in (select json_array_elements_text(${tokens}::text::json))`);
  const taken = await column(db`select pool as v from collector.control_pools
    where kind = ${kind} and pool in (select json_array_elements_text(${pools}::text::json))`);

  const candidates: string[] = [];
  for (const p of found.values()) {
    const excluded = !p.createdAt || p.createdAt <= studyStart
      ? "created_before_s"
      : listedBefore.has(p.pool)
      ? "seen_on_a_list"
      : trendingTokens.has(p.baseToken)
      ? "trending_token"
      : taken.has(p.pool)
      ? "already_a_control"
      : listExclusion(p, s.start);
    if (excluded) reject(excluded);
    else candidates.push(p.pool);
  }

  // Draw and walk (item 17, L103).
  const order = (await drawOrder(event.event_id, candidates)).slice(0, WALK_LIMIT);
  const sets = emptySets<Chosen>();
  let examined = 0;
  walk: for (let i = 0; i < order.length; i += WALK_BATCH) {
    const wanted = order.slice(i, i + WALK_BATCH).map((pool) => found.get(pool)!);
    for (const batch of batches(wanted)) {
      const read = await s.readPair(batch);
      // The cell was already read: running out here is a cut-off, not a search never started.
      if (typeof read === "string") return read === "not_asked" ? "cut_off" : read;
      for (const listed of batch) {
        examined++;
        const d = entryDecision(listed, read.pools.get(listed.pool), read.tokens.get(listed.baseToken), s.start, studyStart);
        if (!d.ok) reject(d.reason);
        else {
          offer(sets, {
            pool: listed.pool, baseToken: listed.baseToken, w: Number(d.baseLiquidity) / Number(d.t0),
            listed, l0: d.l0, t0: d.t0, baseLiquidity: d.baseLiquidity,
          });
        }
        if (sets.full()) break walk;
      }
    }
  }

  const record = JSON.stringify({
    query, age_ranges: cell.ranges, pages: cell.pages, found: found.size, after: candidates.length, examined, rejected,
  });
  const hash = await candidatesHash(candidates);
  const t0 = new Date(event.t0).toISOString();
  await db.begin(async (tx) => {
    for (const [list, chosen] of [["primary", sets.primary], ["relaxed", sets.relaxed]] as const) {
      for (const c of chosen) {
        await tx`insert into collector.controls (event_id, list, pool, base_token, quote_token, pool_created_at,
            selection_run_id, l0, t0_value, w)
          values (${event.event_id}, ${list}, ${c.pool}, ${c.baseToken}, ${c.listed.quoteToken},
            ${c.listed.createdAt!.toISOString()}::timestamptz, ${runId}, ${c.l0}::numeric, ${c.t0}::numeric,
            ${c.baseLiquidity}::numeric / ${c.t0}::numeric)`;
        // Same grid as the trending pool; a pool on both lists is read once.
        for (const hours of CHECK_HOURS) {
          await tx`insert into collector.checks (event_id, subject_kind, pool, offset_h, due_at)
            values (${event.event_id}, 'control', ${c.pool}, ${hours}, ${t0}::timestamptz + make_interval(hours => ${hours}::int))
            on conflict (event_id, pool, offset_h) do nothing`;
        }
      }
    }
    await tx`update collector.events set selection_status = 'done', selection_run_id = ${runId}, selection_reason = null,
        candidates_sha256 = ${hash}, selection_record = ${record}::text::jsonb
      where event_id = ${event.event_id}`;
  });
  return "done";
}
