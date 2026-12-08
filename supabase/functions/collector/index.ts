// The only Deno file. Door lock first, then one run. Takes nothing from the
// request, and answers with pooled counts only.
import postgres from "npm:postgres@3.4.7";
import { gate } from "./core/auth.ts";
import { deadline } from "./core/clock.ts";
import { type Db, runTick } from "./core/tick.ts";

const BUDGET_MS = 110_000; // the platform stops a function at 150 s

const reply = (status: number, body: unknown) => Response.json(body, { status });

Deno.serve(async (req) => {
  const refused = await gate(req, Deno.env.get("COLLECTOR_SECRET"));
  if (refused) return refused;

  const apiKey = Deno.env.get("COINGECKO_API_KEY");
  const dbUrl = Deno.env.get("COLLECTOR_DB_URL"); // the collector_writer login
  if (!apiKey || !dbUrl) {
    console.error("collector: a secret is not set");
    return reply(500, { status: "error" });
  }

  let sql: ReturnType<typeof postgres> | undefined;
  try {
    // Inside the try: a bad URL throws an error that contains the password.
    const local = new URL(dbUrl).hostname === "db"; // the CLI's own network
    sql = postgres(dbUrl, { max: 1, prepare: false, ssl: local ? false : "require" });
    const result = await runTick({
      db: sql as unknown as Db,
      apiKey,
      fetch,
      sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      now: () => new Date(),
      remainingMs: deadline(BUDGET_MS, Date.now).remainingMs,
      log: (line) => console.log(line),
    });
    console.log(`collector: ${JSON.stringify(result)}`);
    return reply(200, result);
  } catch (error) {
    // Only the error code: error objects can carry SQL values and addresses.
    console.error(`collector: run failed (${(error as { code?: string }).code ?? "error"})`);
    return reply(500, { status: "error" });
  } finally {
    await sql?.end({ timeout: 5 });
  }
});
