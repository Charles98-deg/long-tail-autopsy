// The website may read only what docs/contract.json lists. Site side and
// document side; the database side is tests_db/contract.test.ts.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");
const contract = JSON.parse(read("docs/contract.json"));
const site = await import("../site/contract.js");
const VIEWS = ["board_v", "result_v", "status_v", "coin_results_v", "scoreboard_v"] as const;
const names = (v: string): string[] => contract[v].fields.map((f: any) => f.name);

describe("contract", () => {
  test("example rows have exactly the listed fields", () => {
    for (const v of VIEWS) expect(Object.keys(contract[v].example)).toEqual(names(v));
  });

  test("example values stay inside the allowed words", () => {
    for (const v of VIEWS)
      for (const f of contract[v].fields)
        if (f.values) expect(f.values).toContain(contract[v].example[f.name]);
  });

  test("the document names every field", () => {
    const doc = read("docs/CONTRACT.md");
    for (const v of VIEWS) for (const n of names(v)) expect(doc).toContain(`\`${n}\``);
  });

  test("the site asks for exactly these columns, never *", () => {
    expect(site.BOARD_FIELDS).toEqual(names("board_v"));
    expect(site.RESULT_FIELDS).toEqual(names("result_v"));
    expect(site.boardUrl("https://x.test")).toBe(
      `https://x.test/rest/v1/board_v?select=${names("board_v").join(",")}&order=t0.desc`);
    expect(site.STATUS_FIELDS).toEqual(names("status_v"));
    expect(site.statusUrl("https://x.test")).toBe(
      `https://x.test/rest/v1/status_v?select=${names("status_v").join(",")}`);
    expect(site.COIN_FIELDS).toEqual(names("coin_results_v"));
    expect(site.SCOREBOARD_FIELDS).toEqual(names("scoreboard_v"));
    expect(site.coinsUrl("https://x.test")).toBe(
      `https://x.test/rest/v1/coin_results_v?select=${names("coin_results_v").join(",")}&order=t0.desc`);
    expect(site.scoreboardUrl("https://x.test")).toBe(
      `https://x.test/rest/v1/scoreboard_v?select=${names("scoreboard_v").join(",")}&order=day.desc&limit=1`);
    expect(site.resultUrl("https://x.test")).toBe(
      `https://x.test/rest/v1/result_v?select=${names("result_v").join(",")}`);
  });

  test("no other site file reaches the database", () => {
    const files = (readdirSync(join(root, "site"), { recursive: true }) as string[])
      .filter((f) => /\.(js|html)$/.test(f) && f !== "contract.js");
    for (const f of files)
      expect({ f, hit: read(`site/${f}`).match(/rest\/v1|board_rows|result_rows|status_rows|coin_results|scoreboard_rows|\.rpc\(/)?.[0] ?? null })
        .toEqual({ f, hit: null });
  });
});
