// The database side of docs/contract.json, against the LOCAL stack. Synthetic
// rows only, inside a transaction that is rolled back.
import { SQL } from "bun";
import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const db = new SQL("postgresql://postgres:postgres@127.0.0.1:54322/postgres", { max: 1 });
const contract = JSON.parse(readFileSync(join(import.meta.dir, "../docs/contract.json"), "utf8"));

const insert = (table: string, row: object) =>
  db.unsafe(`insert into public.${table} select * from json_populate_record(null::public.${table}, '${JSON.stringify(row)}')`);

beforeEach(async () => {
  await db.unsafe("begin");
  await db.unsafe("set local timezone = 'UTC'");
});
afterEach(async () => { await db.unsafe("rollback"); });
afterAll(async () => { await db.end(); });

describe("contract, database side", () => {
  test("each view has exactly the listed columns and types", async () => {
    for (const v of ["board_v", "result_v", "status_v", "coin_results_v", "scoreboard_v"]) {
      const cols = await db`select column_name, data_type from information_schema.columns
        where table_schema = 'public' and table_name = ${v} order by ordinal_position`;
      expect(cols.map((c: any) => [c.column_name, c.data_type]))
        .toEqual(contract[v].fields.map((f: any) => [f.name, f.type]));
    }
  });

  test("an anonymous visitor reads the board example exactly", async () => {
    await insert("board_rows", contract.board_v.example);
    await db.unsafe("set local role anon");
    const [r] = await db.unsafe("select to_jsonb(v) as j from public.board_v v where pool_address like 'EXAMPLE%'");
    expect(r.j).toEqual(contract.board_v.example);
  });

  test("the result has the listed shape but is hidden before its reveal time", async () => {
    const row = { ...contract.result_v.example, reveal_at: "2030-01-01T00:00:00+00:00" };
    await insert("result_rows", row);
    const [owner] = await db.unsafe("select to_jsonb(v) as j from public.result_v v");
    expect(owner.j).toEqual(row);
    await db.unsafe("set local role anon");
    expect((await db.unsafe("select * from public.result_v")).length).toBe(0);
  });

  test("an anonymous visitor reads the heartbeat example exactly", async () => {
    await db.unsafe("delete from public.status_rows");
    await insert("status_rows", contract.status_v.example);
    await db.unsafe("set local role anon");
    const [r] = await db.unsafe("select to_jsonb(v) as j from public.status_v v");
    expect(r.j).toEqual(contract.status_v.example);
  });

  test("an anonymous visitor cannot enter the private schema", async () => {
    await db.unsafe("set local role anon");
    await expect(db.unsafe("select 1 from collector.events")).rejects.toThrow(/permission denied/);
  });
});
