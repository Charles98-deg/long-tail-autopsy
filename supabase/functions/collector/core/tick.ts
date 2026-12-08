// One run: lock, sweep, due checks, entry readings, close. Everything it learns
// is written as it goes, so a killed run loses only what it had not asked yet.
// Counts it returns are pooled and carry no outcome (item 6).
import { brakeAtRunStart } from "./brake.ts";
import { eventId, runIdOf } from "./clock.ts";
import { type CgRecord, type CgResult, makeCgClient } from "./http.ts";
import { type Listed, parseList, parsePools, parseTokens, rejectedNumbers } from "./parse.ts";
import { batches, entryDecision, readingStatus, tokensOf, type Wanted } from "./rules.ts";
import { CHECK_HOURS, checkAction, inEntryWindow, isLate, orderDue } from "./schedule.ts";
import { censor, type Reading, selectControls } from "./select.ts";

// deno-lint-ignore no-explicit-any
type Row = any;
export type Sql = (strings: TemplateStringsArray, ...values: unknown[]) => PromiseLike<Row[]>;
export type Db = Sql & { begin: (work: (tx: Sql) => Promise<void>) => PromiseLike<unknown> };

export type TickDeps = {
  db: Db;
  apiKey: string;
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  sleep: (ms: number) => Promise<void>;
  now: () => Date;
  remainingMs: () => number;
  log: (line: string) => void;
};

export type TickResult = {
  status: "ok" | "partial" | "busy" | "slot_taken";
  runId: string;
  kind?: "scheduled" | "probe";
  brake: 0 | 1;
  pagesOk: number;
  calls: number;
  http: Record<number, number>;
  enrolled: number;
  selected: number; // lookalike searches finished
  checksRead: number;
  checksMissed: number;
};

const NETWORK = "/onchain/networks/solana";
const DURATIONS = ["24h", "6h", "1h"] as const;
const PAGES = [1, 2, 3, 4, 5];
const ENTRY_TOP = 40;
const ENTRY_RETRY_MS = 60 * 60_000;
const PAIR_BUDGET_MS = 45_000; // do not start a pool call without room for its token call

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...hash].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function gzip(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function runTick(deps: TickDeps): Promise<TickResult> {
  const { db } = deps;
  const start = new Date(Math.floor(deps.now().getTime() / 1000) * 1000); // the same instant as run_id
  const runId = runIdOf(start);
  const result: TickResult = {
    status: "ok", runId, brake: 0, pagesOk: 0, calls: 0, http: {}, enrolled: 0, selected: 0, checksRead: 0, checksMissed: 0,
  };

  const [lock] = await db`select collector.begin_run(${runId}) as state`;
  if (lock.state !== "ok") {
    await db`insert into collector.alerts (run_id, severity, code) values (${runId}, 'info', ${`not_started_${lock.state}`})`;
    return { ...result, status: lock.state };
  }

  try {
    await work(deps, start, runId, result);
    await close(db, runId, result);
  } catch (error) {
    await db`insert into collector.alerts (run_id, severity, code) values (${runId}, 'high', 'run_failed')`;
    await db`select collector.finish_run(${runId}, 'failed', ${result.pagesOk}, ${result.calls})`;
    throw error;
  }
  await db`select collector.refresh_board()`;
  return result;
}

async function close(db: Db, runId: string, result: TickResult) {
  const [row] = await db`select collector.finish_run(${runId}, ${result.status}, ${result.pagesOk}, ${result.calls}) as held`;
  if (!row.held) throw new Error("lost the run lock");
}

async function work(deps: TickDeps, start: Date, runId: string, result: TickResult) {
  const { db } = deps;
  const partial = () => (result.status = "partial");
  const beat = async (phase: string) => {
    const [row] = await db`select collector.beat(${runId}, ${phase}) as held`;
    if (!row.held) throw new Error("lost the run lock");
  };

  const record = async (r: CgRecord) => {
    result.calls++;
    // A body that repeats the key is counted but never stored.
    const echoed = r.body !== null && new TextDecoder().decode(r.body).includes(deps.apiKey);
    if (echoed) await db`insert into collector.alerts (run_id, severity, code) values (${runId}, 'high', 'key_in_body')`;
    const inUrl = r.url.includes(deps.apiKey); // the key goes in a header; this is the backstop
    if (inUrl) await db`insert into collector.alerts (run_id, severity, code) values (${runId}, 'high', 'key_in_url')`;
    result.http[r.status] = (result.http[r.status] ?? 0) + 1;
    await db`insert into collector.api_calls (run_id, endpoint, status) values (${runId}, ${r.endpoint}, ${r.status})`;
    if (!r.body || echoed || inUrl) return;
    const body = r.body as Uint8Array<ArrayBuffer>;
    const params = JSON.stringify(Object.fromEntries(new URL(r.url).searchParams));
    await db`insert into collector.raw_responses (run_id, fetched_at, url, params, source, http_status, sha256, body_gz)
      values (${runId}, ${r.fetchedAt.toISOString()}::timestamptz, ${r.url}, ${params}::text::jsonb, 'pro',
              ${r.status}, ${await sha256Hex(body)}, ${await gzip(body)})`;
  };
  const get = makeCgClient(deps.apiKey, {
    fetch: deps.fetch,
    sleep: deps.sleep,
    remainingMs: deps.remainingMs,
    log: deps.log,
    record,
    reserveCall: async (pair) => (await db`select collector.reserve_call(${pair}) as ok`)[0].ok,
  });

  const [run] = await db`select r.kind, a.s_at from collector.runs r, collector.arming a where r.run_id = ${runId}`;
  result.kind = run.kind;
  result.brake = await brake(deps, get, start, runId);

  // Due checks come first: they cannot be taken later.
  const readPair: ReadPair = async (wanted) => {
    if (deps.remainingMs() < PAIR_BUDGET_MS) return "not_asked";
    const pools = [...new Set(wanted.map((w) => w.pool))];
    const tokens = [...new Set(wanted.flatMap(tokensOf))];
    const poolRes = await get(`${NETWORK}/pools/multi/${pools.join(",")}`, { include_composition: "true" });
    if (!poolRes.ok) return poolRes.attempts ? "failed" : "not_asked";
    const tokenRes = await get(
      `${NETWORK}/tokens/multi/${tokens.join(",")}`,
      { include_inactive_source: "true" },
      { completesPair: true },
    );
    if (!tokenRes.ok) return "failed";
    try {
      const pair = { pools: parsePools(poolRes.body), tokens: parseTokens(tokenRes.body) };
      const refused = rejectedNumbers(poolRes.body) + rejectedNumbers(tokenRes.body);
      if (refused) {
        await db`insert into collector.alerts (run_id, severity, code, detail)
          values (${runId}, 'high', 'rejected_number', ${String(refused)})`;
      }
      return pair;
    } catch {
      await db`insert into collector.alerts (run_id, severity, code) values (${runId}, 'high', 'bad_reading_shape')`;
      return "failed";
    }
  };

  if (result.brake) {
    // Item 21, written before anything can fail: nothing waiting is enrolled.
    await db`update collector.first_seen set state = 'dropped', reason = 'brake', decided_run_id = ${runId}
      where kind = ${run.kind} and state = 'pending'`;
    await db`update collector.events set selection_status = 'none', selection_reason = 'brake'
      where kind = ${run.kind} and selection_status in ('pending', 'repeat_due')`;
  }
  await beat("checks");
  await expireChecks(db, run.kind, start, runId, result);
  await takeChecks(db, run.kind, start, runId, result, readPair, partial);

  // Sweep (item 8).
  await beat("sweep");
  const trending: { rank: number; listed: Listed }[] = [];
  for (const duration of DURATIONS) {
    for (const page of PAGES) {
      const res = await get(`${NETWORK}/trending_pools`, { duration, page, include: "base_token,quote_token,dex" });
      let listed: Listed[] | null = null;
      if (res.ok) {
        try {
          listed = parseList(res.body);
        } catch {
          await db`insert into collector.alerts (run_id, severity, code, detail)
            values (${runId}, 'high', 'bad_list_shape', ${`${duration}:${page}`})`;
        }
      }
      const ranked = (listed ?? []).filter((p) => p.index < 20)
        .map((p) => ({ rank: (page - 1) * 20 + p.index + 1, listed: p }));
      const rows = ranked.map(({ rank, listed: p }) => ({ run_id: runId, duration, rank, pool: p.pool, base_token: p.baseToken }));
      await db.begin(async (tx) => {
        await tx`insert into collector.sweep_pages (run_id, duration, page, ok) values (${runId}, ${duration}, ${page}, ${listed !== null})`;
        await tx`insert into collector.list_entries
          select * from json_populate_recordset(null::collector.list_entries, ${JSON.stringify(rows)}::text::json)`;
      });
      if (!listed) continue;
      result.pagesOk++;
      if (duration === "24h") trending.push(...ranked.filter((r) => r.rank <= ENTRY_TOP));
    }
  }
  const complete = result.pagesOk === DURATIONS.length * PAGES.length;
  if (!complete) partial();

  // A probe counts every pool as new enough, so the search can be tried before S.
  // Probe rows never count and never show.
  let studyStart: Date | null = run.kind === "probe" ? new Date(0) : run.s_at ? new Date(run.s_at) : null;
  if (complete && run.kind === "scheduled" && !studyStart) {
    await db`update collector.arming set s_run_id = ${runId}, s_at = ${start.toISOString()}::timestamptz where s_run_id is null`;
    studyStart = start;
  }

  // Item 8: an incomplete sweep makes no events. A braked or late run still
  // records what it did see, so those pools are never enrolled afterwards.
  const state = !inEntryWindow(start) ? "outside_window" : result.brake ? "skipped" : "pending";
  if (complete || state !== "pending") {
    const reason = state === "skipped" ? "brake" : null;
    const seen = trending.map(({ rank, listed }) => ({
      kind: run.kind, pool: listed.pool, seen_run_id: runId, rank, first_seen_at: start.toISOString(),
      state, reason, decided_run_id: null, listed,
    }));
    await db`insert into collector.first_seen
      select * from json_populate_recordset(null::collector.first_seen, ${JSON.stringify(seen)}::text::json)
      on conflict (kind, pool) do nothing`;
  }

  await beat("entries");
  await takeEntries(db, run.kind, start, runId, studyStart, complete, result, readPair, partial);

  await beat("controls");
  result.selected = await selectControls({
    db, kind: run.kind, runId, start, studyStart, brake: result.brake, remainingMs: deps.remainingMs, get, readPair,
  });
  await censor(db, run.kind); // after the search: a new lookalike may already be listed
}

type Get = (path: string, params: Record<string, string | number>) => Promise<CgResult>;
type ReadPair = (wanted: Wanted[]) => Promise<Reading | "failed" | "not_asked">;

/** Item 21: level 1 is decided once, at the start of the run. */
async function brake(deps: TickDeps, get: Get, start: Date, runId: string): Promise<0 | 1> {
  const { db } = deps;
  const [restart] = await db`select collector.take_restart(${runId}) as owed`;
  const [budget] = await db`select used from collector.call_budget where utc_day = (now() at time zone 'utc')::date`;
  const day = start.toISOString().slice(0, 10);

  const known = await db`select 1 from collector.key_usage where utc_day = ${day}::date`;
  if (!known.length) {
    const res = await get("/key", {});
    if (res.ok) {
      const body = JSON.parse(new TextDecoder().decode(res.body));
      const remaining = body.current_remaining_monthly_calls;
      const credit = body.monthly_call_credit;
      if (Number.isInteger(remaining) && Number.isInteger(credit) && credit > 0) {
        await db`insert into collector.key_usage (utc_day, remaining, credit) values (${day}::date, ${remaining}, ${credit})
          on conflict (utc_day) do nothing`;
      } else {
        await db`insert into collector.alerts (run_id, severity, code) values (${runId}, 'high', 'bad_key_shape')`;
      }
    }
  }
  const [key] = await db`select remaining::float8 / credit as share from collector.key_usage order by utc_day desc limit 1`;
  return brakeAtRunStart(budget?.used ?? 0, key ? Number(key.share) : null, restart.owed);
}

const pendingChecks = (db: Db, kind: string, at: Date) =>
  db`select c.event_id, c.pool, c.offset_h, c.due_at, c.subject_kind, e.l0::text as event_l0,
            case when c.subject_kind = 'treated' then e.base_token else k.base_token end as base_token,
            case when c.subject_kind = 'treated' then e.quote_token else k.quote_token end as quote_token,
            case when c.subject_kind = 'treated' then e.l0 else k.l0 end::text as l0
     from collector.checks c
     join collector.events e on e.event_id = c.event_id and e.kind = ${kind}
     left join lateral (select base_token, quote_token, l0 from collector.controls k
       where k.event_id = c.event_id and k.pool = c.pool limit 1) k on c.subject_kind = 'control'
     where c.state = 'pending' and c.due_at <= ${at.toISOString()}::timestamptz`;

/** Item 20: past its hour, a check is missed and never taken. Said out loud. */
async function expireChecks(db: Db, kind: string, start: Date, runId: string, result: TickResult) {
  const late = (await pendingChecks(db, kind, start)).filter((c) => checkAction(start, new Date(c.due_at)) === "missed");
  if (!late.length) return;
  await db.begin(async (tx) => {
    for (const c of late) {
      await tx`update collector.checks set state = 'missed', run_id = ${runId}
        where event_id = ${c.event_id} and pool = ${c.pool} and offset_h = ${c.offset_h}`;
    }
    await tx`insert into collector.alerts (run_id, severity, code, detail)
      values (${runId}, 'high', 'check_missed', ${String(late.length)})`;
  });
  result.checksMissed = late.length;
}

async function takeChecks(
  db: Db, kind: string, start: Date, runId: string, result: TickResult, readPair: ReadPair, partial: () => void,
) {
  const rows = await pendingChecks(db, kind, start);
  const due = orderDue(rows.map((c) => ({
    pool: c.pool as string,
    due: new Date(c.due_at),
    baseToken: c.base_token as string,
    quoteToken: c.quote_token as string | null,
    row: c,
  })));
  let notAsked = 0;
  for (const batch of batches(due)) {
    const read = await readPair(batch);
    if (read === "not_asked") {
      notAsked += batch.length;
      partial();
      continue;
    }
    // One batch, one transaction: a killed run leaves it whole or untouched.
    await db.begin(async (tx) => {
      for (const { pool, due: dueAt, baseToken, row } of batch) {
        if (read === "failed") {
          await tx`update collector.checks set attempts = attempts + 1
            where event_id = ${row.event_id} and pool = ${pool} and offset_h = ${row.offset_h}`;
          continue;
        }
        const l = read.pools.get(pool)?.reserve ?? null;
        const t = read.tokens.get(baseToken) ?? null;
        const { lStatus, tStatus } = readingStatus(l, t, row.l0);
        await tx`update collector.checks set state = 'read', run_id = ${runId}, taken_at = ${start.toISOString()}::timestamptz,
            l = ${l}::numeric, t = ${t}::numeric, l_status = ${lStatus}, t_status = ${tStatus},
            late = ${isLate(start, dueAt)}, attempts = attempts + 1
          where event_id = ${row.event_id} and pool = ${pool} and offset_h = ${row.offset_h}`;
      }
    });
    if (read === "failed") partial();
    else result.checksRead += batch.length;
  }
  if (notAsked) {
    await db`insert into collector.alerts (run_id, severity, code, detail)
      values (${runId}, 'high', 'checks_not_asked', ${String(notAsked)})`;
  }
}

async function takeEntries(
  db: Db, kind: string, start: Date, runId: string, studyStart: Date | null, complete: boolean,
  result: TickResult, readPair: ReadPair, partial: () => void,
) {
  const decide = (pool: string, state: string, reason: string | null, tx: Sql = db) =>
    tx`update collector.first_seen set state = ${state}, reason = ${reason}, decided_run_id = ${runId}
       where kind = ${kind} and pool = ${pool}`;

  const pending: (Wanted & { rank: number; listed: Listed })[] = [];
  const rows = await db`select pool, rank, first_seen_at, listed::text as listed from collector.first_seen
    where kind = ${kind} and state = 'pending' order by rank, pool`;
  for (const row of rows) {
    if (!inEntryWindow(start)) await decide(row.pool, "outside_window", null);
    else if (start.getTime() - new Date(row.first_seen_at).getTime() > ENTRY_RETRY_MS) {
      await decide(row.pool, "dropped", "no_entry_reading");
    } else {
      const raw = JSON.parse(row.listed);
      const listed: Listed = { ...raw, createdAt: raw.createdAt ? new Date(raw.createdAt) : null };
      pending.push({ pool: row.pool, baseToken: listed.baseToken, quoteToken: listed.quoteToken, rank: row.rank, listed });
    }
  }

  if (!complete) return; // item 8: no new events from this run; they stay waiting
  for (const batch of batches(pending)) {
    const read = await readPair(batch);
    if (typeof read === "string") {
      partial();
      continue;
    }
    for (const { pool, rank, listed } of batch) {
      const d = entryDecision(listed, read.pools.get(pool), read.tokens.get(listed.baseToken), start, studyStart);
      if (!d.ok) {
        await decide(pool, "dropped", d.reason);
        continue;
      }
      const id = await eventId(pool, runId);
      const at = start.toISOString();
      await db.begin(async (tx) => {
        await tx`insert into collector.events (event_id, pool, base_token, quote_token, pool_name, dex_id, rank, run_id,
            t0, pool_created_at, l0, t0_value, w, grp)
          values (${id}, ${pool}, ${listed.baseToken}, ${listed.quoteToken}, ${listed.name}, ${listed.dexId}, ${rank}, ${runId},
            ${at}::timestamptz, ${listed.createdAt!.toISOString()}::timestamptz, ${d.l0}::numeric, ${d.t0}::numeric,
            ${d.baseLiquidity}::numeric / ${d.t0}::numeric, ${d.group})`;
        for (const hours of CHECK_HOURS) {
          await tx`insert into collector.checks (event_id, subject_kind, pool, offset_h, due_at)
            values (${id}, 'treated', ${pool}, ${hours}, ${at}::timestamptz + make_interval(hours => ${hours}::int))`;
        }
        await decide(pool, "enrolled", null, tx);
      });
      result.enrolled++;
    }
  }
}
