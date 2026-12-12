// "Checked on Solana" panel. Responses follow the shapes in Solana's RPC docs and
// GeckoTerminal's public pool endpoint; every address and number here is made up.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as s from "../site/solana.js";

const POOL = "PooL111111111111111111111111111111111111111";
const MINT = "Mint111111111111111111111111111111111111111";
const WSOL = "So11111111111111111111111111111111111111112";
const VAULT_COIN = "VauLtCoin11111111111111111111111111111111111";
const VAULT_SOL = "VauLtSoL111111111111111111111111111111111111";
const WHALE = "WhaLe11111111111111111111111111111111111111";
const WHALE_ACC1 = "WhaLeAcc1111111111111111111111111111111111";
const WHALE_ACC2 = "WhaLeAcc2222222222222222222222222222222222";
const SMALL_ACC = "SmaLLAcc111111111111111111111111111111111111";
const SMALL = "SmaLL111111111111111111111111111111111111111";
const CREATOR = "Creator1111111111111111111111111111111111111";

const gt = (over: Record<string, unknown> = {}) => ({
  data: {
    id: `solana_${POOL}`,
    attributes: { name: "CAT / SOL", base_token_price_usd: "0.001", quote_token_price_usd: "100", reserve_in_usd: "20000", ...over },
    relationships: {
      base_token: { data: { id: `solana_${MINT}`, type: "token" } },
      quote_token: { data: { id: `solana_${WSOL}`, type: "token" } },
    },
  },
});

const mintValue = (info: Record<string, unknown> = {}, program = "spl-token-2022") => ({
  data: { program, parsed: { type: "mint", info: { decimals: 6, supply: "1000000000000000", isInitialized: true, mintAuthority: null, freezeAuthority: null, ...info } } },
});

const tokenAcc = (pubkey: string, mint: string, owner: string, ui: string) => ({
  pubkey,
  account: { data: { parsed: { info: { mint, owner, tokenAmount: { uiAmountString: ui } } } } },
});

// 1e9 coins in all (1e15 raw at 6 decimals).
const largest = [
  { address: VAULT_COIN, amount: "100000000000000" }, // 100M in the pool: left out
  { address: WHALE_ACC1, amount: "150000000000000" }, // one wallet, two accounts: 250M together
  { address: WHALE_ACC2, amount: "100000000000000" },
  { address: SMALL_ACC, amount: "50000000000000" },
];
const owners = [POOL, WHALE, WHALE, SMALL];

describe("reading the pool from CoinGecko", () => {
  test("the coin is the side that is not SOL", () => {
    const c = s.coinFromPool(gt())!;
    expect(c).toMatchObject({ mint: MINT, quoteMint: WSOL, coinSymbol: "CAT", quoteSymbol: "SOL", coinPrice: 0.001, quotePrice: 100, reserveUsd: 20000 });
  });
  test("a pool listed SOL first still finds the coin", () => {
    const j = gt({ name: "SOL / CAT", base_token_price_usd: "100", quote_token_price_usd: "0.001" });
    j.data.relationships = { base_token: { data: { id: `solana_${WSOL}`, type: "token" } }, quote_token: { data: { id: `solana_${MINT}`, type: "token" } } };
    expect(s.coinFromPool(j)).toMatchObject({ mint: MINT, quoteMint: WSOL, coinSymbol: "CAT", coinPrice: 0.001, quotePrice: 100 });
  });
  test("odd names are not shown as names", () => {
    expect(s.coinFromPool(gt({ name: "<img src=x> / SOL" }))!.coinSymbol).toBe("coin");
  });
  test("a broken answer gives nothing", () => {
    expect(s.coinFromPool({})).toBeNull();
    expect(s.coinFromPool({ data: { attributes: {}, relationships: {} } })).toBeNull();
  });
});

describe("the mint", () => {
  test("no authorities left", () => {
    expect(s.mintFacts(mintValue())).toMatchObject({ mintAuthority: null, freezeAuthority: null, permanentDelegate: null, supply: 1000000000000000n, newTokenType: true });
  });
  test("authorities and a permanent delegate are found", () => {
    const f = s.mintFacts(mintValue({ mintAuthority: CREATOR, freezeAuthority: CREATOR, extensions: [{ extension: "permanentDelegate", state: { delegate: CREATOR } }] }, "spl-token"))!;
    expect(f).toMatchObject({ mintAuthority: CREATOR, freezeAuthority: CREATOR, permanentDelegate: CREATOR, newTokenType: false });
  });
  test("an account that is not a mint gives nothing", () => {
    expect(s.mintFacts({ data: { parsed: { type: "account", info: {} } } })).toBeNull();
    expect(s.mintFacts(null)).toBeNull();
  });
});

describe("the pool on Solana", () => {
  const coin = s.coinFromPool(gt())!;
  test("holdings valued at CoinGecko's prices, compared with CoinGecko's figure", () => {
    const p = s.poolCheck(coin, s.ownAccounts([tokenAcc(VAULT_COIN, MINT, POOL, "10000000")]), s.ownAccounts([tokenAcc(VAULT_SOL, WSOL, POOL, "99")]))!;
    // 10M x $0.001 + 99 SOL x $100 = $19,900 against $20,000: half a percent.
    expect(p.chainUsd).toBeCloseTo(19900, 6);
    expect(p.gap).toBeCloseTo(-0.005, 6);
  });
  test("a pool with no token accounts of its own cannot be read alone", () => {
    expect(s.poolCheck(coin, s.ownAccounts([]), s.ownAccounts([tokenAcc(VAULT_SOL, WSOL, POOL, "99")]))).toBeNull();
  });
});

describe("the biggest holders", () => {
  const map = s.ownersOf(largest.map((a) => a.address), owners.map((o) => ({ data: { parsed: { info: { owner: o } } } })));
  test("the pool is left out and one wallet counts once", () => {
    const h = s.topHolders(largest, map, POOL, [VAULT_COIN, VAULT_SOL], 1000000000000000n)!;
    // (250M + 50M) / 1,000M
    expect(h).toEqual({ share: 30, holders: 2, poolLeftOut: true });
  });
  test("without owners, the pool's own account is still left out by its address", () => {
    const h = s.topHolders(largest, new Map(), POOL, [VAULT_COIN], 1000000000000000n)!;
    expect(h).toEqual({ share: 30, holders: 3, poolLeftOut: true });
  });
  test("without anything to tell the pool apart, it is counted and the page says so", () => {
    const h = s.topHolders(largest, new Map(), POOL, [], 1000000000000000n)!;
    expect(h.share).toBe(40);
    expect(h.poolLeftOut).toBe(false);
    expect(s.lines({ coin: s.coinFromPool(gt()), mint: s.mintFacts(mintValue()), pool: "shared", holders: h, at: 0 })
      .find((l) => l.label.startsWith("Share"))!.value).toContain("may include the pool itself");
  });
  test("only ten holders count", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ address: `Acc${"ABCDEFGHJKMN"[i]}${"1".repeat(40)}`, amount: "10" }));
    expect(s.topHolders(many, new Map(), POOL, [], 1000n)!.share).toBe(10);
  });
});

describe("the words on the page", () => {
  const coin = s.coinFromPool(gt())!;
  test("a clean coin", () => {
    const l = s.lines({ coin, mint: s.mintFacts(mintValue()), pool: s.poolCheck(coin, { amount: 10000000, addresses: [VAULT_COIN] }, { amount: 99, addresses: [VAULT_SOL] }), holders: { share: 30, holders: 2, poolLeftOut: true }, at: 0 });
    expect(l.map((x) => x.value)).toEqual([
      "No. Nobody can create more of this coin.",
      "No.",
      "30.0% of all coins (the pool itself left out).",
      "99 SOL and 10M CAT, about $19,900 at CoinGecko’s prices. CoinGecko shows $20,000: the two agree within 5%.",
    ]);
    expect(l.some((x) => x.warn)).toBe(false);
  });
  test("danger signs are flagged", () => {
    const l = s.lines({ coin, mint: s.mintFacts(mintValue({ mintAuthority: CREATOR, freezeAuthority: CREATOR, extensions: [{ extension: "permanentDelegate", state: { delegate: CREATOR } }] })), pool: s.poolCheck(coin, { amount: 1, addresses: [VAULT_COIN] }, { amount: 1, addresses: [VAULT_SOL] }), holders: { share: 72.5, holders: 10, poolLeftOut: true }, at: 0 });
    expect(l.filter((x) => x.warn).length).toBe(5);
    expect(l[0].value).toBe("Yes. The address Crea…1111 can still create more coins.");
    expect(l[4].value).toContain("a 99% gap");
  });
  test("parts that could not be read say so, one by one", () => {
    const l = s.lines({ coin, mint: null, pool: null, holders: null, at: 0 });
    expect(l.map((x) => x.value)).toEqual(Array(3).fill("Could not read this from Solana just now."));
  });
  test("a shared-account exchange is named plainly", () => {
    const l = s.lines({ coin, mint: s.mintFacts(mintValue()), pool: "shared", holders: null, at: 0 });
    expect(l.at(-1)!.value).toContain("cannot be read on its own yet");
  });
});

// A fake network: GeckoTerminal plus a Solana node that answers by method.
function network(opts: { firstNodeDown?: boolean; shared?: boolean; gtDown?: boolean; failMethod?: string } = {}) {
  const calls: string[] = [];
  const fetchFn = async (url: string, init?: any) => {
    if (url.startsWith("https://api.geckoterminal.com/")) {
      calls.push("gt");
      return opts.gtDown ? new Response("", { status: 503 }) : Response.json(gt());
    }
    const body = JSON.parse(init.body);
    calls.push(`${url === s.RPCS[0] ? "node1" : "node2"}:${body.method}`);
    if (opts.firstNodeDown && url === s.RPCS[0]) return new Response("", { status: 429 });
    if (body.method === opts.failMethod) return Response.json({ jsonrpc: "2.0", id: 1, error: { code: -32005, message: "busy" } });
    const ok = (result: unknown) => Response.json({ jsonrpc: "2.0", id: 1, result });
    switch (body.method) {
      case "getAccountInfo": return ok({ value: mintValue() });
      case "getTokenAccountsByOwner": {
        if (opts.shared) return ok({ value: [] });
        const m = body.params[1].mint;
        return ok({ value: m === MINT ? [tokenAcc(VAULT_COIN, MINT, POOL, "10000000")] : [tokenAcc(VAULT_SOL, WSOL, POOL, "99")] });
      }
      case "getTokenLargestAccounts": return ok({ value: largest });
      case "getMultipleAccounts": return ok({ value: owners.map((o) => ({ data: { parsed: { info: { owner: o } } } })) });
    }
    return ok(null);
  };
  return { fetchFn: fetchFn as unknown as typeof fetch, calls };
}

describe("reading everything for one pool", () => {
  test("all parts read; read-only methods only", async () => {
    const net = network();
    const r: any = await s.checkOnSolana(POOL, net.fetchFn, () => 5);
    expect(r.at).toBe(5);
    expect(r.mint.mintAuthority).toBeNull();
    expect(r.pool.gap).toBeCloseTo(-0.005, 6);
    expect(r.holders).toEqual({ share: 30, holders: 2, poolLeftOut: true });
    const methods = new Set(net.calls.filter((c) => c !== "gt").map((c) => c.split(":")[1]));
    expect([...methods].sort()).toEqual(["getAccountInfo", "getMultipleAccounts", "getTokenAccountsByOwner", "getTokenLargestAccounts"]);
  });
  test("a busy first node hands over to the second", async () => {
    const net = network({ firstNodeDown: true });
    const r: any = await s.checkOnSolana(POOL, net.fetchFn);
    expect(r.holders.share).toBe(30);
    expect(net.calls).toContain("node2:getAccountInfo");
  });
  test("a shared-account exchange is reported as such", async () => {
    const r: any = await s.checkOnSolana(POOL, network({ shared: true }).fetchFn);
    expect(r.pool).toBe("shared");
    expect(r.holders.poolLeftOut).toBe(true); // the owner lookup still finds the pool
  });
  test("one failing call spoils only its own line", async () => {
    const r: any = await s.checkOnSolana(POOL, network({ failMethod: "getTokenLargestAccounts" }).fetchFn);
    expect(r.holders).toBeNull();
    expect(r.mint).not.toBeNull();
    expect(r.pool).not.toBeNull();
  });
  test("without CoinGecko's answer Solana is not asked", async () => {
    const net = network({ gtDown: true });
    expect(await s.checkOnSolana(POOL, net.fetchFn)).toEqual({ failed: true });
    expect(net.calls).toEqual(["gt"]);
  });
  test("a bad address asks nobody", async () => {
    const net = network();
    expect(await s.checkOnSolana("not an address", net.fetchFn)).toEqual({ failed: true });
    expect(net.calls).toEqual([]);
  });
});

test("the page's security policy lets the browser reach both Solana nodes and nothing new besides", () => {
  const html = readFileSync(join(import.meta.dir, "..", "site/index.html"), "utf8");
  const connect = html.match(/connect-src ([^;]+);/)![1].split(" ");
  for (const node of s.RPCS) expect(connect).toContain(node);
  expect(connect.length).toBe(5);
});
