// Who is enrolled, and how each reading is labelled (METHODOLOGY section 2,
// L67, L85; amendment items 13 and 19). Labels are about data quality only:
// nothing here computes an outcome (item 6).
import majors from "./major_tokens.json" with { type: "json" };
import type { Listed, PoolReading } from "./parse.ts";

const MAX_AGE_MS = 48 * 3_600_000;
export const MAJOR_MINTS: ReadonlySet<string> = new Set(
  [majors.wrapped_sol, majors.stablecoins, majors.liquid_staking].flat(),
);

const positive = (v: string | null | undefined): v is string => v != null && Number(v) > 0;

export type Exclusion = "older_than_48h" | "no_liquidity" | "bonding_curve" | "major_pair";

/** The rules that need only the list entry; the same order as derive_board.py. */
export function listExclusion(p: Listed, t0: Date): Exclusion | null {
  if (p.createdAt && t0.getTime() - p.createdAt.getTime() > MAX_AGE_MS) return "older_than_48h";
  if (!positive(p.reserve)) return "no_liquidity";
  if (p.bondingCurve) return "bonding_curve";
  if (MAJOR_MINTS.has(p.baseToken)) return "major_pair";
  return null;
}

export type Decision =
  | { ok: true; group: "main" | "outside"; l0: string; t0: string; baseLiquidity: string }
  | { ok: false; reason: Exclusion | "pool_missing" | "no_age" | "no_composition" | "no_token_liquidity" };

export function entryDecision(
  p: Listed,
  pool: PoolReading | undefined,
  tokenTotal: string | null | undefined,
  at: Date,
  studyStart: Date | null,
): Decision {
  if (!pool) return { ok: false, reason: "pool_missing" };
  // The entry reading, not the list, supplies L(t0).
  const excluded = listExclusion({ ...p, reserve: pool.reserve }, at);
  if (excluded) return { ok: false, reason: excluded };
  if (!p.createdAt || p.createdAt > at) return { ok: false, reason: "no_age" };
  const composition = [pool.baseLiquidity, pool.quoteLiquidity, pool.baseBalance, pool.quoteBalance];
  if (composition.some((v) => v === null)) return { ok: false, reason: "no_composition" };
  if (!positive(tokenTotal)) return { ok: false, reason: "no_token_liquidity" };
  return {
    ok: true,
    group: studyStart && p.createdAt > studyStart ? "main" : "outside",
    l0: pool.reserve!,
    t0: tokenTotal,
    baseLiquidity: pool.baseLiquidity!,
  };
}

export function readingStatus(l: string | null, t: string | null, l0: string) {
  // A token total of 0 while the pool still holds over 20% is treated as missing.
  const zeroInvalid = t !== null && Number(t) === 0 && (l === null || Number(l) > 0.2 * Number(l0));
  return {
    lStatus: l === null ? "missing" : "ok",
    tStatus: t === null ? "missing" : zeroInvalid ? "zero_invalid" : "ok",
  };
}

const BATCH = 50; // addresses per multi call

export type Wanted = { pool: string; baseToken: string; quoteToken: string | null };

export const tokensOf = (w: Wanted): string[] =>
  w.quoteToken && !MAJOR_MINTS.has(w.quoteToken) ? [w.baseToken, w.quoteToken] : [w.baseToken];

/** Splits so that one pool call and one token call always cover a batch. */
export function batches<T extends Wanted>(items: T[]): T[][] {
  const out: T[][] = [];
  let current: T[] = [];
  let tokens = new Set<string>();
  for (const item of items) {
    const next = new Set([...tokens, ...tokensOf(item)]);
    if (current.length && (current.length >= BATCH || next.size > BATCH)) {
      out.push(current);
      current = [];
      tokens = new Set(tokensOf(item));
    } else tokens = next;
    current.push(item);
  }
  if (current.length) out.push(current);
  return out;
}
