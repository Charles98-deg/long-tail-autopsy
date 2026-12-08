// Lookalike matching rules: METHODOLOGY L101-L105 and amendment items 15-17.
// Synthetic data only.
import { describe, expect, test } from "bun:test";
import { ageBin, candidatesHash, drawOrder, emptySets, liquidityBin, offer, readCell }
  from "../supabase/functions/collector/core/match";

describe("cells", () => {
  test.each([[0, [0, 1]], [3599, [0, 1]], [3600, [1, 6]], [21600, [6, 24]], [86400, [24, 48]], [172800, [24, 48]]])(
    "age %p s is in bin %p", (age, bin) => expect(ageBin(age)).toEqual(bin as [number, number]));

  test.each([
    ["9999.99", 0, 10_000], ["10000", 10_000, 50_000], ["50000", 50_000, 250_000],
    ["250000", 250_000, 1_000_000], ["1000000", 1_000_000, null],
  ])("liquidity %p is in %p..%p", (l, min, max) => expect(liquidityBin(l)).toEqual({ min, max }));

  test("a cell is read to its first empty page", async () => {
    const asked: number[] = [];
    const out = await readCell([0, 1], async (_range, page) => {
      asked.push(page);
      return page <= 2 ? [`p${page}`] : [];
    });
    expect(asked).toEqual([1, 2, 3]);
    expect(out).toEqual({ items: ["p1", "p2"], pages: 3, ranges: [[0, 1]] });
  });

  test("a cell reaching 50 pages is halved and every part read to its end", async () => {
    const out = await readCell([1, 6], async ([lo, hi], page) => {
      if (hi - lo === 5) return [`wide${page}`];
      return page === 1 ? [`part${lo}`, "shared"] : [];
    });
    expect(out!.ranges).toEqual([[1, 3.5], [3.5, 6]]);
    expect(out!.items).toContain("part1");
    expect(out!.items).toContain("part3.5");
  });

  test("a search that never ends fails after 200 pages, it is never sampled", async () => {
    let asked = 0;
    expect(await readCell([0, 1], async () => (asked++, ["same"]))).toBeNull();
    expect(asked).toBe(200);
  });

  test("a failed page fails the whole cell", async () => {
    expect(await readCell([0, 1], async (_r, page) => page === 1 ? ["a"] : null)).toBeNull();
  });
});

describe("draw", () => {
  test("order is by sha256(event_id:pool), whatever the input order", async () => {
    // expected order computed with sha256sum, not with this code
    const expected = ["PoolB", "PoolA", "PoolC"];
    expect(await drawOrder("e1", ["PoolA", "PoolB", "PoolC"])).toEqual(expected);
    expect(await drawOrder("e1", ["PoolC", "PoolA", "PoolB"])).toEqual(expected);
  });

  test("the list hash is over the sorted addresses", async () => {
    // printf 'a\nb' | sha256sum
    expect(await candidatesHash(["b", "a"])).toBe("7e18f737311b2dc3b2f269dd78396b0351f14fb66efa879f768cb23181883c78");
  });

  test("first three per list, by share w, with different base tokens", () => {
    const sets = emptySets();
    const take = (pool: string, base: string, w: number) => offer(sets, { pool, baseToken: base, w });
    take("A", "t1", 0.6); // relaxed only
    take("B", "t2", 0.9);
    take("C", "t2", 0.95); // same token as B: neither list takes it twice
    take("D", "t3", 0.8);
    take("E", "t4", 0.49); // neither
    take("F", "t5", 1.2);
    take("G", "t6", 0.9); // both lists are full by now
    expect(sets.primary.map((c) => c.pool)).toEqual(["B", "D", "F"]);
    expect(sets.relaxed.map((c) => c.pool)).toEqual(["A", "B", "D"]);
    expect(sets.full()).toBe(true);
  });
});
