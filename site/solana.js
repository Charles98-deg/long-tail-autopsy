// "Checked on Solana": facts about a coin read straight from the Solana blockchain,
// in the visitor's browser, from a free public Solana node. Read-only: no wallet,
// no signature, no fee. Display only: nothing here feeds the study or its count
// (docs/DECISIONS.md item 32).
//
// One CoinGecko call (GeckoTerminal's keyless pool endpoint) says which coin the pool
// trades and what CoinGecko thinks the pool holds. Everything else is asked of Solana:
//   getAccountInfo           the coin's mint: who can make more, who can freeze, supply
//   getAccountInfo           the pool account itself: where it keeps its two coins (its vaults)
//   getMultipleAccounts      the two vaults: what the pool really holds
//   getTokenLargestAccounts  the 20 biggest token accounts of the coin
//   getMultipleAccounts      who owns those 20 accounts, so one wallet counts once
// Free public nodes refuse the heavy "find every account of an owner" questions, so the pool's
// vaults are read from the pool account's own bytes, for exchanges whose layout we know, and
// a layout is only trusted when the two coin addresses it contains are the pool's two coins.
import { isAddress, money, QUOTE_MINTS, shortAddr, utc } from "./model.js";

// Free public nodes, tried in order. Both answer browsers (CORS) without a key.
export const RPCS = ["https://api.mainnet-beta.solana.com", "https://solana-rpc.publicnode.com"];
const TIMEOUT_MS = 12000;
// The top-10 holders line is off: free public nodes refuse getTokenLargestAccounts from browsers
// (owner's choice, 12 Dec). To turn it back on, point RPCS at a node that answers it (for example a
// key limited to the site's address) and set this to true.
export const HOLDERS_ENABLED = false;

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

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
/** Bytes to a Solana address (base58). */
export function base58(bytes) {
  let n = 0n;
  for (const b of bytes) n = n * 256n + BigInt(b);
  let out = "";
  while (n > 0n) { out = ALPHABET[Number(n % 58n)] + out; n /= 58n; }
  for (const b of bytes) { if (b !== 0) break; out = `1${out}`; }
  return out;
}

const fromBase64 = (text) => {
  const bin = atob(text);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

// Where an exchange's pool account stores its two coin addresses and its two vaults (byte offsets).
// Pump.fun's PumpSwap is most of the study; Raydium's two common pool kinds are the rest.
export const LAYOUTS = [
  { name: "PumpSwap", mints: [43, 75], vaults: [139, 171] },
  { name: "Raydium AMM v4", mints: [400, 432], vaults: [336, 368] },
  { name: "Raydium CPMM", mints: [168, 200], vaults: [72, 104] },
];

/**
 * The pool's two vaults, read from the pool account (getAccountInfo, base64): { coinVault, quoteVault, layout }.
 * Null when no known layout holds exactly this pool's two coins: then nothing is guessed.
 */
export function vaultsOf(value, coin) {
  const raw = value?.data;
  if (!Array.isArray(raw) || raw[1] !== "base64" || typeof raw[0] !== "string") return null;
  let bytes;
  try { bytes = fromBase64(raw[0]); } catch { return null; }
  const key = (o) => base58(bytes.subarray(o, o + 32));
  for (const l of LAYOUTS) {
    if (bytes.length < Math.max(...l.mints, ...l.vaults) + 32) continue;
    const [m0, m1] = l.mints.map(key);
    const [v0, v1] = l.vaults.map(key);
    if (m0 === coin.mint && m1 === coin.quoteMint) return { coinVault: v0, quoteVault: v1, layout: l.name };
    if (m1 === coin.mint && m0 === coin.quoteMint) return { coinVault: v1, quoteVault: v0, layout: l.name };
  }
  return null;
}

/** A vault's balance from getMultipleAccounts (jsonParsed); null unless it holds the expected coin. */
export function vaultAmount(acc, mint) {
  const info = acc?.data?.parsed?.info;
  const ui = num(info?.tokenAmount?.uiAmountString);
  return info?.mint === mint && Number.isFinite(ui) ? ui : null;
}

/** What the pool holds on Solana, valued at CoinGecko's own prices, beside CoinGecko's figure. */
export function poolCheck(coin, coinAmount, quoteAmount) {
  if (coinAmount === null || quoteAmount === null) return null;
  const chainUsd = coinAmount * coin.coinPrice + quoteAmount * coin.quotePrice;
  const gap = coin.reserveUsd > 0 && Number.isFinite(chainUsd) ? chainUsd / coin.reserveUsd - 1 : NaN;
  return { coinAmount, quoteAmount, chainUsd, coingeckoUsd: coin.reserveUsd, gap };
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
  const failed = (part) => {
    const why = check.errors?.[part];
    if (why && why.split("; ").every((w) => /: (refused|busy)$/.test(w)))
      return "The free public Solana nodes would not answer this just now. Try again later.";
    return `Could not read this from Solana just now${why ? ` (${why})` : ""}.`;
  };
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
  if (holders === undefined) { /* line switched off */ }
  else if (holders === null) out.push({ label: "Share held by the 10 biggest holders", value: failed("holders") });
  else if (holders) {
    const why = holders.poolLeftOut ? "the pool itself left out" : "this may include the pool itself";
    out.push({ label: "Share held by the 10 biggest holders", value: `${holders.share.toFixed(1)}% of all coins (${why}).`, warn: holders.share >= 50 });
  }
  if (pool === null) out.push({ label: "Money in the pool, read on Solana", value: failed("pool") });
  else if (pool === "unknown") out.push({ label: "Money in the pool, read on Solana", value: "We do not yet know how this exchange lays out its pools, so this one cannot be read on its own." });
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
    const all = mint && mint.decimals !== null ? Number(mint.supply) / 10 ** mint.decimals : NaN;
    if (all > 0 && Number.isFinite(pool.coinAmount))
      out.push({ label: `Share of all ${name} inside the pool`, value: `${Math.min(100, (pool.coinAmount / all) * 100).toFixed(1)}%. The rest is held outside it.` });
  }
  return out;
}

export const readAt = (ms) => utc(new Date(ms).toISOString());

// ---- Reading (the only part that touches the network) ----

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reason = (e) => (e?.name === "TimeoutError" ? "no answer in time"
  : e?.message === "HTTP 429" ? "busy" : e?.message === "HTTP 403" ? "refused" : e?.message === "Failed to fetch" ? "could not connect" : e?.message ?? "error");

/** One JSON-RPC call, trying each public node in turn; a busy node gets one second try. */
export async function rpc(method, params, fetchFn = fetch, nodes = RPCS, pause = 1200) {
  const why = [];
  for (const url of nodes) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetchFn(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (json?.error) throw new Error(`node error ${json.error.code}`);
        if (!("result" in (json ?? {}))) throw new Error("no result");
        return json.result;
      } catch (e) {
        if (e?.message === "HTTP 429" && attempt === 0) { await wait(pause); continue; }
        why.push(`${new URL(url).hostname}: ${reason(e)}`);
        break;
      }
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
export async function checkOnSolana(poolAddress, fetchFn = fetch, now = Date.now, pause = 1200, withHolders = HOLDERS_ENABLED) {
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
  const ask = (method, params, part, nodes) => settle(rpc(method, params, fetchFn, nodes, pause), errors, part);
  const [mintRes, poolRes] = await Promise.all([
    ask("getAccountInfo", [coin.mint, parsed], "mint"),
    ask("getAccountInfo", [poolAddress, { encoding: "base64" }], "pool"),
  ]);
  const mint = mintRes === undefined ? null : mintFacts(mintRes?.value) ?? null;

  let pool = null;
  const vaults = poolRes === undefined ? undefined : vaultsOf(poolRes?.value, coin);
  if (vaults === null) pool = "unknown";
  else if (vaults) {
    const got = await ask("getMultipleAccounts", [[vaults.coinVault, vaults.quoteVault], parsed], "pool");
    if (got !== undefined) {
      pool = poolCheck(coin, vaultAmount(got?.value?.[0], coin.mint), vaultAmount(got?.value?.[1], coin.quoteMint));
      if (pool) pool.layout = vaults.layout;
      else errors.pool = "the vaults did not hold the pool’s coins";
    }
  }

  let holders = withHolders ? null : undefined;
  if (withHolders && mint) {
    // The busiest question: the second node first, as the first refuses it for browsers.
    const largestRes = await ask("getTokenLargestAccounts", [coin.mint], "holders", [...RPCS].reverse());
    const largest = largestRes?.value;
    if (Array.isArray(largest)) {
      const addrs = largest.map((x) => x?.address).filter(isAddress);
      const ownersRes = addrs.length ? await ask("getMultipleAccounts", [addrs, parsed], "owners") : { value: [] };
      const owners = ownersOf(addrs, ownersRes?.value);
      holders = topHolders(largest, owners, poolAddress, vaults ? [vaults.coinVault, vaults.quoteVault] : [], mint.supply);
    }
  }
  return { coin, mint, pool, holders, errors, at: now() };
}
