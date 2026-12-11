// Check grid and failure rules (amendment items 2 and 20; METHODOLOGY L36, L67).
export const CHECK_HOURS = [1, 6, 24, 48, 72] as const;
const HOUR_MS = 3_600_000;
const RETRY_MS = 60 * 60_000;
const LATE_MS = 30 * 60_000;
// Window 1 is the locked study (amendment item 2). Window 2 is a second, separate
// study fixed in writing before it opens (docs/METHODOLOGY_AMENDMENT_2026-12-12_ROLLING.md, item 4); it is counted on
// its own and never mixed into window 1.
const WINDOW_END_MS = Date.parse("2026-12-11T23:59:59Z");
export const W2_START = "2026-12-15T01:15:00Z";
const W2_START_MS = Date.parse(W2_START);
const W2_END_MS = Date.parse("2026-12-27T23:59:59Z");
/** Window 1 stored data stays as it stood when its runs were due to stop (item 2). */
export const W1_FROZEN_AFTER_RUN = "2026-12-15T01:00:00Z";

export const dueAt = (t0: Date, hours: number): Date => new Date(t0.getTime() + hours * HOUR_MS);

/** "missed" is final: a check is never taken more than 60 minutes after it was due. */
export function checkAction(runStart: Date, due: Date): "wait" | "take" | "missed" {
  const after = runStart.getTime() - due.getTime();
  if (after < 0) return "wait";
  return after <= RETRY_MS ? "take" : "missed";
}

export const isLate = (runStart: Date, due: Date): boolean =>
  runStart.getTime() - due.getTime() > LATE_MS;

export function windowOf(t0: Date): 1 | 2 | null {
  const t = t0.getTime();
  if (t <= WINDOW_END_MS) return 1;
  if (t >= W2_START_MS && t <= W2_END_MS) return 2;
  return null;
}

export const inEntryWindow = (t0: Date): boolean => windowOf(t0) !== null;

/** Due time, then pool address: nearest to expiring first, whatever the arm (item 21). */
export function orderDue<T extends { pool: string; due: Date }>(checks: readonly T[]): T[] {
  return [...checks].sort((a, b) =>
    a.due.getTime() - b.due.getTime() || (a.pool < b.pool ? -1 : a.pool > b.pool ? 1 : 0)
  );
}
