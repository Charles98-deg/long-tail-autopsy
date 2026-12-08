// Reads the three CoinGecko answers the collector uses. Numbers stay as decimal
// strings so the database stores exactly what was sent. A missing or unreadable
// number is null, never zero.

export type Listed = {
  index: number; // position on its page, kept when other rows are unreadable
  pool: string;
  name: string | null;
  baseToken: string;
  quoteToken: string | null;
  dexId: string | null;
  dexName: string | null;
  createdAt: Date | null;
  reserve: string | null;
  bondingCurve: boolean;
};

export type PoolReading = {
  reserve: string | null;
  baseLiquidity: string | null;
  quoteLiquidity: string | null;
  baseBalance: string | null;
  quoteBalance: string | null;
};

// deno-lint-ignore no-explicit-any
type Json = any;

const badShape = () => new Error("unexpected response shape");
// No negative, no huge exponent: neither is a real amount, and both can upset the database.
const DECIMAL = /^\d{1,30}(\.\d{1,100})?([eE][+-]?[0-9]{1,2})?$/;
const ADDRESS = /^[A-Za-z0-9]{1,64}$/; // nothing that could alter a request path
const DEX_ID = /^[a-z0-9_-]{1,64}$/; // one DEX, never a list
const MAX_TEXT = 64;

function decimal(v: unknown): string | null {
  const s = typeof v === "number" ? String(v) : typeof v === "string" ? v.trim() : "";
  return DECIMAL.test(s) ? s : null;
}

// Pool names are chosen by token creators: no control or direction characters,
// no broken Unicode, and a length limit.
const text = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  return v.replace(/[\p{Cc}\p{Cf}]/gu, "").toWellFormed().slice(0, MAX_TEXT).toWellFormed() || null;
};
const address = (v: unknown): string | null => {
  const bare = typeof v === "string" ? v.replace(/^[a-z]+_/, "") : "";
  return ADDRESS.test(bare) ? bare : null;
};

function document(body: Uint8Array): { data: Json[]; included: Json[] } {
  const json = JSON.parse(new TextDecoder().decode(body));
  if (!Array.isArray(json?.data)) throw badShape();
  return { data: json.data, included: Array.isArray(json.included) ? json.included : [] };
}

/** Rows that cannot be read are left out; a page with none readable is refused. */
export function parseList(body: Uint8Array): Listed[] {
  const { data, included } = document(body);
  const dexNames = new Map(
    included.filter((i) => i?.type === "dex").map((i) => [i.id, text(i.attributes?.name)]),
  );
  const out: Listed[] = [];
  data.forEach((item, index) => {
    const a = item?.attributes;
    const pool = address(a?.address);
    const baseToken = address(item?.relationships?.base_token?.data?.id);
    if (!pool || !baseToken) return;
    const rawDex = item.relationships.dex?.data?.id;
    const dexId = typeof rawDex === "string" && DEX_ID.test(rawDex) ? rawDex : null;
    const created = new Date(text(a.pool_created_at) ?? "");
    out.push({
      index,
      pool,
      name: text(a.name),
      baseToken,
      quoteToken: address(item.relationships.quote_token?.data?.id),
      dexId,
      dexName: (dexId && dexNames.get(dexId)) || null,
      createdAt: Number.isNaN(created.getTime()) ? null : created,
      reserve: decimal(a.reserve_in_usd),
      // item 13: excluded when present and not completed
      bondingCurve: Boolean(a.launchpad_details) && a.launchpad_details.completed !== true,
    });
  });
  if (data.length && !out.length) throw badShape();
  return out;
}

export function parsePools(body: Uint8Array): Map<string, PoolReading> {
  const out = new Map<string, PoolReading>();
  for (const item of document(body).data) {
    const a = item?.attributes;
    const pool = address(a?.address);
    if (!pool) continue;
    out.set(pool, {
      reserve: decimal(a.reserve_in_usd),
      baseLiquidity: decimal(a.base_token_liquidity_usd),
      quoteLiquidity: decimal(a.quote_token_liquidity_usd),
      baseBalance: decimal(a.base_token_balance),
      quoteBalance: decimal(a.quote_token_balance),
    });
  }
  return out;
}

export function parseTokens(body: Uint8Array): Map<string, string | null> {
  const out = new Map<string, string | null>();
  for (const item of document(body).data) {
    const token = address(item?.attributes?.address);
    if (!token) continue;
    out.set(token, decimal(item.attributes.total_reserve_in_usd));
  }
  return out;
}

const NUMBER_FIELDS = ["reserve_in_usd", "base_token_liquidity_usd", "quote_token_liquidity_usd",
  "base_token_balance", "quote_token_balance", "total_reserve_in_usd"];

/** Values that were sent but could not be accepted. An absent one is not counted. */
export function rejectedNumbers(body: Uint8Array): number {
  return document(body).data.flatMap((item) => NUMBER_FIELDS.map((f) => item?.attributes?.[f]))
    .filter((v) => v !== undefined && v !== null && decimal(v) === null).length;
}
