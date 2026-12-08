// Locks and failure rules of the collector. Synthetic data only; no network.
import { describe, expect, test } from "bun:test";
import { gate } from "../supabase/functions/collector/core/auth";
import { deadline, eventId, runIdOf, slotOf } from "../supabase/functions/collector/core/clock";
import { makeCgClient } from "../supabase/functions/collector/core/http";

const SECRET = "s".repeat(40);
const KEY = "SENTINEL_KEY_XYZ";
const req = (method: string, secret?: string, url = "https://x.test/collector") =>
  new Request(url, { method, headers: secret ? { "x-collector-secret": secret } : {} });

describe("door lock", () => {
  test("only POST", async () => {
    expect((await gate(req("GET", SECRET), SECRET))?.status).toBe(405);
  });
  test.each([[undefined], ["wrong"], ["s".repeat(39)], ["t".repeat(40)]])(
    "refuses secret %p", async (given) => {
      const res = await gate(req("POST", given), SECRET);
      expect(res?.status).toBe(401);
      expect(await res?.json()).toEqual({ status: "error" });
    });
  test.each([[undefined], [""], ["short"]])("stays shut when the configured secret is %p", async (configured) => {
    expect((await gate(req("POST", configured || "x"), configured))?.status).toBe(401);
  });
  test("lets the scheduler in, whatever the query says", async () => {
    expect(await gate(req("POST", SECRET, "https://x.test/collector?page=99"), SECRET)).toBeNull();
  });
});

describe("clock", () => {
  const at = new Date("2026-12-08T00:29:59.987Z");
  test("run id and 15-minute slot", () => {
    expect(runIdOf(at)).toBe("2026-12-08T00:29:59Z");
    expect(slotOf(at)).toBe("2026-12-08T00:15:00Z");
  });
  test("event id matches the amendment's formula", async () => {
    // expected value computed with sha256sum, not with this code
    expect(await eventId("PoolSynth111", "2026-12-08T00:15:00Z"))
      .toBe("5fb261bd2f2aae5737a6111742da469402e0674dcdd57ecda8d91bd70ab42977");
  });
  test("deadline counts down", () => {
    let now = 1_000;
    const d = deadline(110_000, () => now);
    now += 100_000;
    expect(d.remainingMs()).toBe(10_000);
  });
});

type Reply = number | "throw" | { status: number; body?: string; headers?: Record<string, string> };

function harness(replies: Reply[], opts: { cap?: number; remaining?: number } = {}) {
  const seen: { url: string; init: RequestInit }[] = [];
  const waits: number[] = [];
  const logs: string[] = [];
  let reserved = 0;
  let remaining = opts.remaining ?? 110_000;
  const pairFlags: boolean[] = [];
  const records: { status: number; body: Uint8Array | null; url: string }[] = [];
  const client = makeCgClient(KEY, {
    fetch: async (url: string, init: RequestInit) => {
      seen.push({ url, init });
      const r = replies[Math.min(seen.length - 1, replies.length - 1)];
      if (r === "throw") throw new Error(`boom ${KEY}`);
      const spec = typeof r === "number" ? { status: r } : r;
      return new Response(spec.body ?? '{"data":[]}', { status: spec.status, headers: spec.headers });
    },
    sleep: async (ms: number) => { waits.push(ms); remaining -= ms; },
    remainingMs: () => remaining,
    reserveCall: async (completesPair: boolean) => {
      pairFlags.push(completesPair);
      return ++reserved <= (opts.cap ?? 100);
    },
    record: async (r) => { records.push(r); },
    log: (line: string) => logs.push(line),
  });
  return { client, seen, waits, logs, pairFlags, records, reserved: () => reserved };
}

describe("CoinGecko calls", () => {
  test("key goes in the header only and redirects are refused", async () => {
    const h = harness([200]);
    const res = await h.client("/onchain/networks/solana/trending_pools", { duration: "24h", page: 1 });
    expect(res.ok).toBe(true);
    expect(h.seen[0].url).toBe(
      "https://pro-api.coingecko.com/api/v3/onchain/networks/solana/trending_pools?duration=24h&page=1");
    expect(h.seen[0].init.redirect).toBe("error");
    expect(new Headers(h.seen[0].init.headers).get("x-cg-pro-api-key")).toBe(KEY);
  });

  test("429 waits at least Retry-After, then succeeds", async () => {
    const h = harness([{ status: 429, headers: { "retry-after": "7" } }, 200]);
    const res = await h.client("/x", {});
    expect(res.ok).toBe(true);
    expect(h.waits[0]).toBeGreaterThanOrEqual(7_000);
    expect(h.reserved()).toBe(2);
  });

  test.each([[500], ["throw"], [{ status: 200, body: "<html>" }]] as [Reply][])(
    "gives up after three tries on %p", async (reply) => {
      const h = harness([reply]);
      const res = await h.client("/x", {});
      expect(res.ok).toBe(false);
      expect(h.seen.length).toBe(3);
      expect(h.reserved()).toBe(3);
    });

  test("a plain 400 is not retried", async () => {
    const h = harness([400]);
    expect(await h.client("/x", {})).toMatchObject({ ok: false, reason: "http", status: 400 });
    expect(h.seen.length).toBe(1);
  });

  test("daily cap reached means no request leaves", async () => {
    const h = harness([200], { cap: 0 });
    expect(await h.client("/x", {})).toMatchObject({ ok: false, reason: "cap" });
    expect(h.seen.length).toBe(0);
  });

  test("too little time left means no request leaves", async () => {
    const h = harness([200], { remaining: 5_000 });
    expect(await h.client("/x", {})).toMatchObject({ ok: false, reason: "deadline" });
    expect(h.seen.length).toBe(0);
    expect(h.reserved()).toBe(0);
  });

  test("a Retry-After past the deadline stops the run", async () => {
    const h = harness([{ status: 429, headers: { "retry-after": "600" } }]);
    expect(await h.client("/x", {})).toMatchObject({ ok: false, reason: "deadline" });
    expect(h.waits).toEqual([]);
  });

  test("the key and the pool addresses never reach logs or results", async () => {
    const h = harness(["throw"]);
    const res = await h.client("/onchain/networks/solana/pools/multi/ADDRSYNTH1,ADDRSYNTH2", {});
    expect(JSON.stringify([res, h.logs])).not.toContain(KEY);
    expect(h.logs.join()).not.toContain("ADDRSYNTH");
  });

  test.each([["/../secret"], ["https://evil.test/x"], ["//evil.test/x"], ["/%2e%2e/x"], ["/x?a=1"], ["/x#y"]])(
    "refuses the path %p", async (path) => {
      const h = harness([200]);
      await expect(h.client(path, {})).rejects.toThrow("bad path");
      expect(h.seen.length).toBe(0);
    });

  test("only the first try of a pair's second half may pass the cap", async () => {
    const h = harness([500]);
    await h.client("/x", {}, { completesPair: true });
    expect(h.pairFlags).toEqual([true, false, false]);
  });

  test("every try is handed over for storage, failures included", async () => {
    const h = harness([{ status: 500, body: '{"error":"x"}' }, "throw", 200]);
    await h.client("/x", { page: 1 });
    expect(h.records.map((r) => r.status)).toEqual([500, 0, 200]);
    expect(new TextDecoder().decode(h.records[0].body!)).toBe('{"error":"x"}');
    expect(h.records[1].body).toBeNull();
    expect(h.records[2].url).toEndWith("/x?page=1");
    expect(JSON.stringify(h.records)).not.toContain(KEY);
  });

  test("a storage failure stops the run instead of passing silently", async () => {
    const client = makeCgClient(KEY, {
      fetch: async () => new Response('{"data":[]}'),
      sleep: async () => {},
      remainingMs: () => 100_000,
      reserveCall: async () => true,
      record: async () => { throw new Error("db down"); },
      log: () => {},
    });
    await expect(client("/x", {})).rejects.toThrow("db down");
  });

  test.each([["{}"], ["null"], ["[]"], ['{"error":"nope"}']])(
    "an onchain answer %p without data is a failed request", async (body) => {
      const h = harness([{ status: 200, body }]);
      expect(await h.client("/onchain/pools/megafilter", {})).toMatchObject({ ok: false, reason: "bad_body" });
    });

  test("the account answer needs no data field", async () => {
    const h = harness([{ status: 200, body: '{"monthly_call_credit":1}' }]);
    expect((await h.client("/key", {})).ok).toBe(true);
  });

  test("a single address is also kept out of the logs", async () => {
    const h = harness([400]);
    await h.client(`/onchain/networks/solana/pools/${"A".repeat(44)}`, {});
    expect(h.logs.join()).not.toContain("AAAA");
  });

  test("a Retry-After given as a date is honoured", async () => {
    const at = new Date(Date.now() + 30_000).toUTCString();
    const h = harness([{ status: 429, headers: { "retry-after": at } }, 200]);
    await h.client("/x", {});
    expect(h.waits[0]).toBeGreaterThan(25_000);
  });

  test.each([[{ status: 429, headers: { "retry-after": "600" } }], [429]] as [Reply][])(
    "after a 429 that cannot be waited out (%p) nothing else is asked", async (reply) => {
      const h = harness([reply]);
      await h.client("/x", {});
      const asked = h.seen.length;
      expect(await h.client("/y", {})).toMatchObject({ ok: false, reason: "rate_limited", attempts: 0 });
      expect(h.seen.length).toBe(asked);
    });

  test("the second half of a pair may start with less time left", async () => {
    const h = harness([200], { remaining: 8_000 });
    expect((await h.client("/x", {}, { completesPair: true })).ok).toBe(true);
  });

  test("no key, no client, and the error names nothing", () => {
    expect(() => makeCgClient("", {} as never)).toThrow("API key is not set");
  });
});
