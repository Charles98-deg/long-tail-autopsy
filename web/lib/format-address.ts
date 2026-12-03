/** Truncate a base58 Solana address as head...tail (e.g. 6xKp...9vQm). */
export function truncateSolanaAddress(
  address: string,
  head = 4,
  tail = 4
): string {
  const trimmed = address.trim();
  if (trimmed.length <= head + tail + 3) {
    return trimmed;
  }
  return `${trimmed.slice(0, head)}...${trimmed.slice(-tail)}`;
}
