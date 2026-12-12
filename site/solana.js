// "Checked on Solana": facts about a coin read straight from the Solana blockchain,
// in the visitor's browser, from a free public Solana node. Read-only: no wallet,
// no signature, no fee. Display only: nothing here feeds the study or its count
// (docs/DECISIONS.md item 32).
//
// One CoinGecko call (GeckoTerminal's keyless pool endpoint) says which coin the pool
// trades and what CoinGecko thinks the pool holds. Everything else is asked of Solana:
//   getAccountInfo           the coin's mint: who can make more, who can freeze, supply
//   getTokenAccountsByOwner  the pool's own token accounts: what the pool really holds
//   getTokenLargestAccounts  the 20 biggest token accounts of the coin
//   getMultipleAccounts      who owns those 20 accounts, so one wallet counts once
import { isAddress, money, QUOTE_MINTS, shortAddr, utc } from "./model.js";

// Free public nodes, tried in order. Both answer browsers (CORS) without a key.
export const RPCS = ["https://api.mainnet-beta.solana.com", "https://solana-rpc.publicnode.com"];
const TIMEOUT_MS = 12000;

export const poolInfoUrl = (pool) => isAddress(pool)
  ? `https://api.geckoterminal.com/api/v2/networks/solana/pools/${pool}`
  : null;

const num = (v) => (v === null || v === undefined || v === "" ? NaN : Number(v));
const mintOf = (rel) => {
  const id = rel?.data?.id;
  return typeof id === "string" && id.startsWith("solana_") && isAddress(id.slice(7)) ? id.slice(7) : null;
};

/** Which coin a pool trades, its price and the quote's, and the pool's money, as CoinGecko reports them. */
export function coinFromPool(json) {
  const a = json?.data?.attributes;
  const r = json?.data?.relationships;
  const base = mintOf(r?.base_token);
  const quote = mintOf(r?.quote_token);
  if (!a || !base || !quote) return null;
  // The coin is the side that is not SOL, USDC or USDT; if both or neither are, the base side.
  const coinIsBase = !(QUOTE_MINTS.has(base) && !QUOTE_MINTS.has(quote));
  const names = String(a.name ?? "").split(" / ");
  const [coinName, quoteName] = coinIsBase ? [names[0], names[1]] : [names[1], names[0]];
  const clean = (s, fallback) => (typeof s === "string" && /^[\p{L}\p{N} $._-]{1,20}$/u.test(s.trim()) ? s.trim() : fallback);
  return {
    mint: coinIsBase ? base : quote,
    quoteMint: coinIsBase ? quote : base,
    coinSymbol: clean(coinName, "coin"),
    quoteSymbol: clean(quoteName, "the other side"),
    coinPrice: num(coinIsBase ? a.base_token_price_usd : a.quote_token_price_usd),
    quotePrice: num(coinIsBase ? a.quote_token_price_usd : a.base_token_price_usd),
    reserveUsd: num(a.reserve_in_usd),
  };
}

/** The mint account, read with jsonParsed. Null when it is not a token mint. */
export function mintFacts(value) {
  const d = value?.data;
  const info = d?.parsed?.info;
  if (d?.parsed?.type !== "mint" || !info || typeof info.supply !== "string") return null;
  let supply;
  try { supply = BigInt(info.supply); } catch { return null; }
  const ext = Array.isArray(info.extensions) ? info.extensions : [];
  const delegate = ext.find((e) => e?.extension === "permanentDelegate")?.state?.delegate;
  return {
    mintAuthority: isAddress(info.mintAuthority) ? info.mintAuthority : null,
    freezeAuthority: isAddress(info.freezeAuthority) ? info.freezeAuthority : null,
    permanentDelegate: isAddress(delegate) ? delegate : null,
    supply,
    decimals: Number.isInteger(info.decimals) ? info.decimals : null,
    newTokenType: d.program === "spl-token-2022",
  };
}

/** The token accounts the pool itself owns for one mint: total amount and their addresses. */
export function ownAccounts(value) {
  if (!Array.isArray(value)) return null;
  let amount = 0;
  const addresses = [];
  for (const acc of value) {
    const t = acc?.account?.data?.parsed?.info?.tokenAmount;
    const ui = num(t?.uiAmountString);
    if (!isAddress(acc?.pubkey) || !Number.isFinite(ui)) continue;
    amount += ui;
    addresses.push(acc.pubkey);
  }
  return { amount, addresses };
}

/**
 * What the pool holds on Solana, valued at CoinGecko's own prices, beside CoinGecko's figure.
 * Null when the pool keeps no token accounts of its own (some exchanges pool every market's
 * coins in one shared account, so a single pool cannot be read this way).
 */
export function poolCheck(coin, coinSide, quoteSide) {
  if (!coinSide?.addresses.length || !quoteSide?.addresses.length) return null;
  const chainUsd = coinSide.amount * coin.coinPrice + quoteSide.amount * coin.quotePrice;
  const gap = coin.reserveUsd > 0 && Number.isFinite(chainUsd) ? chainUsd / coin.reserveUsd - 1 : NaN;
  return { coinAmount: coinSide.amount, quoteAmount: quoteSide.amount, chainUsd, coingeckoUsd: coin.reserveUsd, gap };
}

/**
 * Share of all coins held by the 10 biggest holders. Accounts the pool itself owns are left
 * out (that is the pool, not a holder) and one owner's accounts count once.
 * `largest` is getTokenLargestAccounts' value; `owners` maps token account to its owner.
 */
export function topHolders(largest, owners, pool, poolAccounts, supply) {
  if (!Array.isArray(largest) || typeof supply !== "bigint" || supply <= 0n) return null;
  const skip = new Set(poolAccounts ?? []);
  const byOwner = new Map();
  let poolLeftOut = false;
  for (const a of largest) {
    if (!isAddress(a?.address) || typeof a.amount !== "string") continue;
    let amount;
    try { amount = BigInt(a.amount); } catch { continue; }
    const owner = owners?.get(a.address) ?? a.address;
    if (skip.has(a.address) || owner === pool) { poolLeftOut = true; continue; }
    byOwner.set(owner, (byOwner.get(owner) ?? 0n) + amount);
  }
  const top = [...byOwner.values()].sort((x, y) => (y > x ? 1 : y < x ? -1 : 0)).slice(0, 10);
  const held = top.reduce((s, v) => s + v, 0n);
  return { share: Number((held * 10000n) / supply) / 100, holders: top.length, poolLeftOut };
}

/** Owners of token accounts, from getMultipleAccounts (jsonParsed), in the same order as asked. */
export function ownersOf(addresses, value) {
  const out = new Map();
  if (!Array.isArray(value)) return out;
  value.forEach((acc, i) => {
    const owner = acc?.data?.parsed?.info?.owner;
    if (isAddress(addresses[i]) && isAddress(owner)) out.set(addresses[i], owner);
  });
  return out;
}

const amount = (n) => (Number.isFinite(n)
  ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: n >= 1000 ? 1 : 2 }).format(n)
  : "—");

/** The plain-English lines the coin page shows. Each part can fail on its own. */
export function lines(check) {
  const out = [];
  const { coin, mint, pool, holders } = check;
  const failed = (part) => `Could not read this from Solana just now${check.errors?.[part] ? ` (${check.errors[part]})` : ""}.`;
  const name = coin?.coinSymbol ?? "this coin";
  if (mint === null) {
    out.push({ label: `Can anyone make more ${name}?`, value: failed("mint") });
  } else if (mint) {
    out.push(mint.mintAuthority
      ? { label: `Can anyone make more ${name}?`, value: `Yes. The address ${shortAddr(mint.mintAuthority)} can still create more coins.`, warn: true }
      : { label: `Can anyone make more ${name}?`, value: "No. Nobody can create more of this coin." });
    out.push(mint.freezeAuthority
      ? { label: "Can anyone freeze holders’ coins?", value: `Yes. The address ${shortAddr(mint.freezeAuthority)} can freeze them.`, warn: true }
      : { label: "Can anyone freeze holders’ coins?", value: "No." });
    if (mint.permanentDelegate)
      out.push({ label: "Can anyone move holders’ coins without asking?", value: `Yes. The address ${shortAddr(mint.permanentDelegate)} can.`, warn: true });
  }
  if (holders === null) out.push({ label: "Share held by the 10 biggest holders", value: failed("holders") });
  else if (holders) {
    const why = holders.poolLeftOut ? "the pool itself left out" : "this may include the pool itself";
    out.push({ label: "Share held by the 10 biggest holders", value: `${holders.share.toFixed(1)}% of all coins (${why}).`, warn: holders.share >= 50 });
  }
  if (pool === null) out.push({ label: "Money in the pool, read on Solana", value: failed("pool") });
  else if (pool === "shared") out.push({ label: "Money in the pool, read on Solana", value: "This exchange keeps many pools’ coins in shared accounts, so this one pool cannot be read on its own yet." });
  else if (pool) {
    const agree = Number.isFinite(pool.gap)
      ? Math.abs(pool.gap) < 0.05
        ? `CoinGecko shows ${money(pool.coingeckoUsd) ?? "—"}: the two agree within 5%.`
        : `CoinGecko shows ${money(pool.coingeckoUsd) ?? "—"}: a ${Math.round(Math.abs(pool.gap) * 100)}% gap.`
      : "CoinGecko gives no figure to compare.";
    out.push({
      label: "Money in the pool, read on Solana",
      value: `${amount(pool.quoteAmount)} ${coin.quoteSymbol} and ${amount(pool.coinAmount)} ${name}, about ${money(pool.chainUsd) ?? "—"} at CoinGecko’s prices. ${agree}`,
      warn: Number.isFinite(pool.gap) && Math.abs(pool.gap) >= 0.05,
    });
  }
  return out;
}

export const readAt = (ms) => utc(new Date(ms).toISOString());

// ---- Reading (the only part that touches the network) ----

/** One JSON-RPC call, trying each public node in turn. */
export async function rpc(method, params, fetchFn = fetch) {
  const why = [];
  for (const url of RPCS) {
    try {
      const res = await fetchFn(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json?.error) throw new Error(`RPC ${json.error.code}`);
      if (!("result" in (json ?? {}))) throw new Error("no result");
      return json.result;
    } catch (e) {
      why.push(`${new URL(url).hostname}: ${e?.name === "TimeoutError" ? "no answer in time" : e?.message === "Failed to fetch" ? "could not connect" : e?.message ?? "error"}`);
    }
  }
  throw new Error(why.join("; ") || "no node answered");
}

// Resolves to the value, or undefined on failure; failures are kept in `errors` for the page.
const settle = (p, errors, part) => p.then((v) => v, (e) => { if (errors) errors[part] = String(e?.message ?? e).slice(0, 160); return undefined; });

/**
 * Everything the panel needs, for one pool. Never throws: a part that cannot be read is null.
 * Returns { coin, mint, pool, holders, at }, or { failed: true } when even the coin is unknown.
 */
export async function checkOnSolana(poolAddress, fetchFn = fetch, now = Date.now) {
  const url = poolInfoUrl(poolAddress);
  if (!url) return { failed: true };
  let coin;
  try {
    const res = await fetchFn(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    coin = res.ok ? coinFromPool(await res.json()) : null;
  } catch {
    coin = null;
  }
  if (!coin) return { failed: true };

  const parsed = { encoding: "jsonParsed" };
  const errors = {};
  const [mintRes, coinSideRes, quoteSideRes, largestRes] = await Promise.all([
    settle(rpc("getAccountInfo", [coin.mint, parsed], fetchFn), errors, "mint"),
    settle(rpc("getTokenAccountsByOwner", [poolAddress, { mint: coin.mint }, parsed], fetchFn), errors, "pool"),
    settle(rpc("getTokenAccountsByOwner", [poolAddress, { mint: coin.quoteMint }, parsed], fetchFn), errors, "pool"),
    settle(rpc("getTokenLargestAccounts", [coin.mint], fetchFn), errors, "holders"),
  ]);

  const mint = mintRes === undefined ? null : mintFacts(mintRes?.value) ?? null;
  const coinSide = coinSideRes === undefined ? undefined : ownAccounts(coinSideRes?.value);
  const quoteSide = quoteSideRes === undefined ? undefined : ownAccounts(quoteSideRes?.value);
  let pool;
  if (coinSide === undefined || quoteSide === undefined || coinSide === null || quoteSide === null) pool = null;
  else pool = poolCheck(coin, coinSide, quoteSide) ?? "shared";

  let holders = null;
  const largest = largestRes?.value;
  if (Array.isArray(largest) && mint) {
    const addrs = largest.map((a) => a?.address).filter(isAddress);
    const ownersRes = addrs.length ? await settle(rpc("getMultipleAccounts", [addrs, parsed], fetchFn), errors, "owners") : { value: [] };
    const owners = ownersOf(addrs, ownersRes?.value);
    const poolAccounts = [...(coinSide?.addresses ?? []), ...(quoteSide?.addresses ?? [])];
    holders = topHolders(largest, owners, poolAddress, poolAccounts, mint.supply);
  }
  return { coin, mint, pool, holders, errors, at: now() };
}
