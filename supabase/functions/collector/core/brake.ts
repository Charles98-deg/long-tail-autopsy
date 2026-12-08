// Amendment item 21. Counts are the collector's own request attempts per UTC day.
const LEVEL_1_CALLS = 15_000;
const LEVEL_2_CALLS = 20_000;
const MIN_KEY_SHARE = 0.2;

/** Level 1 (no entries, no control searches; checks continue) holds for a whole run. */
export function brakeAtRunStart(
  callsToday: number,
  keyShareRemaining: number | null,
  firstRunAfterStop = false,
): 0 | 1 {
  const keyLow = keyShareRemaining !== null && keyShareRemaining < MIN_KEY_SHARE;
  return firstRunAfterStop || callsToday >= LEVEL_1_CALLS || keyLow ? 1 : 0;
}

/** Level 2: nothing leaves, except the token call of a pool call already made. */
export function requestAllowed(callsToday: number, completesStartedPair: boolean): boolean {
  return callsToday < LEVEL_2_CALLS || (completesStartedPair && callsToday === LEVEL_2_CALLS);
}
