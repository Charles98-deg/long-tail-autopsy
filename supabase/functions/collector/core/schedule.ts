// Check grid and failure rules (amendment items 2 and 20; METHODOLOGY L36, L67).
export const CHECK_HOURS = [1, 6, 24, 48, 72] as const;
const HOUR_MS = 3_600_000;
const RETRY_MS = 60 * 60_000;
const LATE_MS = 30 * 60_000;
const WINDOW_END_MS = Date.parse("2026-12-11T23:59:59Z");

export const dueAt = (t0: Date, hours: number): Date => new Date(t0.getTime() + hours * HOUR_MS);

/** "missed" is final: a check is never taken more than 60 minutes after it was due. */
export function checkAction(runStart: Date, due: Date): "wait" | "take" | "missed" {
  const after = runStart.getTime() - due.getTime();
  if (after < 0) return "wait";
  return after <= RETRY_MS ? "take" : "missed";
}

export const isLate = (runStart: Date, due: Date): boolean =>
  runStart.getTime() - due.getTime() > LATE_MS;

export const inEntryWindow = (t0: Date): boolean => t0.getTime() <= WINDOW_END_MS;

/** Due time, then pool address: nearest to expiring first, whatever the arm (item 21). */
export function orderDue<T extends { pool: string; due: Date }>(checks: readonly T[]): T[] {
  return [...checks].sort((a, b) =>
    a.due.getTime() - b.due.getTime() || (a.pool < b.pool ? -1 : a.pool > b.pool ? 1 : 0)
  );
}
