// Reading API answers and deciding who is enrolled (METHODOLOGY L67, L85, section 2;
// amendment items 13, 19, 20). Synthetic data only.
import { describe, expect, test } from "bun:test";
import majorsCopy from "../supabase/functions/collector/core/major_tokens.json";
import majorsConfig from "../config/major_tokens.json";
import { parseList, parsePools, parseTokens, rejectedNumbers } from "../supabase/functions/collector/core/parse";
import { entryDecision, listExclusion, readingStatus } from "../supabase/functions/collector/core/rules";

const bytes = (v: unknown) => new TextEncoder().encode(JSON.stringify(v));
const item = (addr: string, over: Record<string, unknown> = {}, base = `BASE${addr}`) => ({
  type: "pool",
  attributes: { address: addr, name: `${addr} / SOL`, pool_created_at: "2026-12-08T09:00:00Z", reserve_in_usd: "1000.5", ...over },
  relationships: {
    base_token: { data: { id: `solana_${base}` } },
    quote_token: { data: { id: "solana_So11111111111111111111111111111111111111112" } },
    dex: { data: { id: "dexx" } },
  },
});
const at = new Date("2026-12-08T10:00:00Z");

test("the bundled major-token list is the committed one", () => {
  expect(majorsCopy).toEqual(majorsConfig);
});

describe("parsing", () => {
  test("a list page keeps order and strips the network prefix", () => {
    const list = parseList(bytes({ data: [item("P1"), item("P2")], included: [{ type: "dex", id: "dexx", attributes: { name: "Dex X" } }] }));
    expect(list.map((p) => p.pool)).toEqual(["P1", "P2"]);
    expect(list[0]).toMatchObject({ baseToken: "BASEP1", dexId: "dexx", dexName: "Dex X", reserve: "1000.5" });
  });
  test("one bad row is left out and the others keep their rank", () => {
    const list = parseList(bytes({ data: [item("P1"), item("a.b"), item("a,b"), { attributes: {} }, item("P5")] }));
    expect(list.map((p) => [p.pool, p.index])).toEqual([["P1", 0], ["P5", 4]]);
  });
  test("hostile text is cleaned and absurd numbers count as missing", () => {
    const [p] = parseList(bytes({ data: [item("P1", { name: "A\u0000B\ud800C\u202eD" + "x".repeat(500), reserve_in_usd: "1e999999" })] }));
    expect(p.name!.startsWith("AB\ufffdCD")).toBe(true);
    expect(p.name!.length).toBeLessThanOrEqual(64);
    expect(p.reserve).toBeNull();
    expect(parseList(bytes({ data: [item("P1", { reserve_in_usd: "-5" })] }))[0].reserve).toBeNull();
  });
  test("a page where no row can be read is refused loudly", () => {
    expect(() => parseList(bytes({ data: [{ attributes: {} }] }))).toThrow("unexpected response shape");
    expect(() => parseList(bytes({ data: {} }))).toThrow("unexpected response shape");
  });
  test("pool and token answers are keyed by address; bad numbers become null", () => {
    const pools = parsePools(bytes({ data: [item("P1", { base_token_liquidity_usd: "400", quote_token_liquidity_usd: "x", base_token_balance: "5", quote_token_balance: "6" })] }));
    expect(pools.get("P1")).toMatchObject({ reserve: "1000.5", baseLiquidity: "400", quoteLiquidity: null });
    const tokens = parseTokens(bytes({ data: [{ attributes: { address: "T1", total_reserve_in_usd: "500" } }, { attributes: { address: "T2", total_reserve_in_usd: null } }] }));
    expect(tokens.get("T1")).toBe("500");
    expect(tokens.get("T2")).toBeNull();
    expect(tokens.has("T3")).toBe(false);
  });
});

test("a DEX id that is not a plain id is dropped", () => {
  const odd = item("P1") as any;
  odd.relationships.dex.data.id = "a,b&x=1";
  expect(parseList(bytes({ data: [odd] }))[0].dexId).toBeNull();
});

describe("eligibility", () => {
  const listed = (over: Record<string, unknown> = {}, base?: string) => parseList(bytes({ data: [item("P1", over, base)] }))[0];

  test.each([
    [{}, undefined, null],
    [{ pool_created_at: "2026-12-06T09:59:59Z" }, undefined, "older_than_48h"],
    [{ reserve_in_usd: "0" }, undefined, "no_liquidity"],
    [{ reserve_in_usd: null }, undefined, "no_liquidity"],
    [{ launchpad_details: { completed: false } }, undefined, "bonding_curve"],
    [{ launchpad_details: { completed: true } }, undefined, null],
    [{}, "So11111111111111111111111111111111111111112", "major_pair"],
  ])("list filter %p %p -> %p", (over, base, reason) => {
    expect(listExclusion(listed(over, base), at)).toBe(reason);
  });

  const reading = { reserve: "1000", baseLiquidity: "450", quoteLiquidity: "550", baseBalance: "1", quoteBalance: "2" };

  test("enrolled with its share w; main only if created after S", () => {
    expect(entryDecision(listed(), reading, "500", at, new Date("2026-12-08T00:00:00Z")))
      .toEqual({ ok: true, group: "main", l0: "1000", t0: "500", baseLiquidity: "450" });
    expect(entryDecision(listed(), reading, "500", at, new Date("2026-12-08T09:30:00Z")))
      .toMatchObject({ ok: true, group: "outside" });
    expect(entryDecision(listed(), reading, "500", at, null)).toMatchObject({ ok: true, group: "outside" });
  });
  test.each([
    [undefined, "500", "pool_missing"],
    [{ ...reading, reserve: "0" }, "500", "no_liquidity"],
    [{ ...reading, quoteLiquidity: null }, "500", "no_composition"],
    [reading, undefined, "no_token_liquidity"],
    [reading, "0", "no_token_liquidity"],
  ])("entry reading %p, token %p -> dropped %p", (pool, token, reason) => {
    expect(entryDecision(listed(), pool, token, at, null)).toEqual({ ok: false, reason });
  });

  test.each([
    ["900", "400", "ok", "ok"],
    ["900", "0", "ok", "zero_invalid"],
    ["100", "0", "ok", "ok"],
    [null, "400", "missing", "ok"],
    ["900", null, "ok", "missing"],
  ])("reading L=%p T=%p is stored as %p/%p", (l, t, ls, ts) => {
    expect(readingStatus(l, t, "1000")).toEqual({ lStatus: ls, tStatus: ts });
  });
});

// Seen on the first real run (8 Dec): composition values carry 40 to 49 decimal
// places. Made-up digits, same shape.
describe("very long decimals", () => {
  const long = `12345.${"7".repeat(49)}`;
  const body = (value: string) => new TextEncoder().encode(JSON.stringify({ data: [{ attributes: {
    address: "POOL1", reserve_in_usd: value, base_token_liquidity_usd: value,
    quote_token_liquidity_usd: value, base_token_balance: value, quote_token_balance: value,
  } }] }));

  test("are kept exactly as sent", () => {
    const read = parsePools(body(long)).get("POOL1")!;
    expect(read).toEqual({ reserve: long, baseLiquidity: long, quoteLiquidity: long, baseBalance: long, quoteBalance: long });
  });

  test("an absurd length is still refused", () => {
    expect(parsePools(body(`1.${"7".repeat(101)}`)).get("POOL1")!.reserve).toBeNull();
  });
});

describe("numbers we refuse are counted, absent ones are not", () => {
  const bytes2 = (attributes: object) => new TextEncoder().encode(JSON.stringify({ data: [{ attributes }] }));
  test("present but unreadable counts; null, missing and good do not", () => {
    expect(rejectedNumbers(bytes2({ reserve_in_usd: "1", base_token_liquidity_usd: null }))).toBe(0);
    expect(rejectedNumbers(bytes2({ reserve_in_usd: "-1", total_reserve_in_usd: "abc", quote_token_balance: 2 }))).toBe(2);
  });
});
