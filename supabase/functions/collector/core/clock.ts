// Run ids, 15-minute slots, event ids (amendment items 8 and 17) and the run deadline.
const SLOT_MS = 15 * 60 * 1000;

/** Run start in UTC as YYYY-MM-DDTHH:MM:SSZ. */
export const runIdOf = (at: Date): string => at.toISOString().slice(0, 19) + "Z";

export const slotOf = (at: Date): string =>
  runIdOf(new Date(Math.floor(at.getTime() / SLOT_MS) * SLOT_MS));

export async function eventId(pool: string, runId: string): Promise<string> {
  const bytes = new TextEncoder().encode(`solana:${pool}:24h:40:${runId}`);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function deadline(budgetMs: number, now: () => number = Date.now) {
  const end = now() + budgetMs;
  return { remainingMs: (): number => end - now() };
}
