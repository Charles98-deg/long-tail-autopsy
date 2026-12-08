// Pure matching rules for lookalikes (METHODOLOGY L101-L105; amendment items
// 15-17). No network, no database.

export type Range = [number, number]; // pool age in hours

const AGE_BINS: Range[] = [[0, 1], [1, 6], [6, 24], [24, 48]];
const LIQUIDITY_EDGES = [0, 10_000, 50_000, 250_000, 1_000_000];
const PAGE_LIMIT = 50;
// A safety stop, not a sample: a search needing more pages ends with no lookalikes.
export const SEARCH_PAGE_LIMIT = 200;
const MIN_WIDTH_HOURS = 1 / 60;
const PER_SET = 3;

export function ageBin(ageSeconds: number): Range {
  const hours = ageSeconds / 3600;
  return AGE_BINS.find(([, max]) => hours < max) ?? AGE_BINS[AGE_BINS.length - 1];
}

export function liquidityBin(l0: string): { min: number; max: number | null } {
  const l = Number(l0);
  let i = LIQUIDITY_EDGES.length - 1;
  while (i > 0 && l < LIQUIDITY_EDGES[i]) i--;
  return { min: LIQUIDITY_EDGES[i], max: LIQUIDITY_EDGES[i + 1] ?? null };
}

/**
 * Reads a cell to its first empty page. A cell that reaches 50 pages is halved by
 * age, repeatedly, and every part is read to its end (item 16). Null if any page
 * fails: a half-read cell is never drawn from.
 */
export async function readCell<T>(
  range: Range,
  page: (range: Range, page: number) => Promise<T[] | null>,
  budget = { left: SEARCH_PAGE_LIMIT },
): Promise<{ items: T[]; pages: number; ranges: Range[] } | null> {
  const items: T[] = [];
  let pages = 0;
  for (let n = 1; n <= PAGE_LIMIT; n++) {
    if (budget.left-- <= 0) return null;
    const got = await page(range, n);
    if (got === null) return null;
    pages++;
    if (!got.length) return { items, pages, ranges: [range] };
    items.push(...got);
  }
  const [lo, hi] = range;
  if (hi - lo <= MIN_WIDTH_HOURS) return null; // cannot be split further: fail, do not sample
  const middle = (lo + hi) / 2;
  const left = await readCell([lo, middle], page, budget);
  const right = left && await readCell([middle, hi], page, budget);
  if (!left || !right) return null;
  return {
    items: [...left.items, ...right.items],
    pages: pages + left.pages + right.pages,
    ranges: [...left.ranges, ...right.ranges],
  };
}

async function sha256Hex(value: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
  return Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Item 17: ascending sha256(event_id:pool). */
export async function drawOrder(eventId: string, pools: string[]): Promise<string[]> {
  const keyed = await Promise.all(pools.map(async (pool) => ({ pool, key: await sha256Hex(`${eventId}:${pool}`) })));
  return keyed.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0).map((k) => k.pool);
}

export const candidatesHash = (pools: string[]): Promise<string> => sha256Hex([...pools].sort().join("\n"));

export type Pick = { pool: string; baseToken: string; w: number };

export function emptySets<T extends Pick>() {
  const primary: T[] = [];
  const relaxed: T[] = [];
  return { primary, relaxed, full: () => primary.length >= PER_SET && relaxed.length >= PER_SET };
}

/** Offers the next candidate of the walk to both lists. */
export function offer<T extends Pick>(sets: { primary: T[]; relaxed: T[] }, candidate: T): void {
  for (const [list, minimum] of [[sets.primary, 0.8], [sets.relaxed, 0.5]] as const) {
    const taken = list.some((c) => c.baseToken === candidate.baseToken);
    if (list.length < PER_SET && candidate.w >= minimum && !taken) list.push(candidate);
  }
}
