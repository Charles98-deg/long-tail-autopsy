// "Checked on Solana" panel. Responses follow the shapes in Solana's RPC docs and
// GeckoTerminal's public pool endpoint; every address and number here is made up.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as s from "../site/solana.js";

const key = (n: number) => s.base58(new Uint8Array(32).fill(n));
const POOL = key(1);
const MINT = key(2);
const WSOL = "So11111111111111111111111111111111111111112";
const VAULT_COIN = key(3);
const VAULT_SOL = key(4);
const WHALE = key(5);
const WHALE_ACC1 = key(6);
const WHALE_ACC2 = key(7);
const SMALL_ACC = key(8);
const SMALL = key(9);
const CREATOR = key(10);
const hex = (h: string) => Uint8Array.from(h.match(/../g)!.map((x) => parseInt(x, 16)));

// base58 decode, for building pool accounts in tests only.
const ALPHA = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function bytesOf(addr: string): Uint8Array {
  let n = 0n;
  for (const c of addr) n = n * 58n + BigInt(ALPHA.indexOf(c));
  const out = new Uint8Array(32);
  for (let i = 31; i >= 0; i--) { out[i] = Number(n & 255n); n >>= 8n; }
  return out;
}
// A pool account with the given layout, as getAccountInfo returns it in base64.
function poolAccount(layout: { mints: number[]; vaults: number[] }, mints: string[], vaults: string[], size = 300) {
  const buf = new Uint8Array(Math.max(size, 500));
  layout.mints.forEach((o, i) => buf.set(bytesOf(mints[i]), o));
  layout.vaults.forEach((o, i) => buf.set(bytesOf(vaults[i]), o));
  return { data: [btoa(String.fromCharCode(...buf)), "base64"] };
}
const PUMP = s.LAYOUTS[0];
const vault = (mint: string, owner: string, ui: string) => ({ data: { parsed: { info: { mint, owner, tokenAmount: { uiAmountString: ui } } } } });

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

describe("addresses", () => {
  test("bytes become the same addresses Solana uses", () => {
    expect(s.base58(new Uint8Array(32))).toBe("11111111111111111111111111111111");
    expect(s.base58(hex("06ddf6e1d765a193d9cbe146ceeb79ac1cb485ed5f5b37913a8cf5857eff00a9"))).toBe("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
    expect(s.base58(hex("069b8857feab8184fb687f634618c035dac439dc1aeb3b5598a0f00000000001"))).toBe(WSOL);
  });
});

describe("the pool on Solana", () => {
  const coin = s.coinFromPool(gt())!;
  test("a PumpSwap pool's vaults are found where its two coins are", () => {
    expect(s.vaultsOf(poolAccount(PUMP, [MINT, WSOL], [VAULT_COIN, VAULT_SOL]), coin)).toEqual({ coinVault: VAULT_COIN, quoteVault: VAULT_SOL, layout: "PumpSwap" });
  });
  test("each known layout is read, either way round", () => {
    for (const l of s.LAYOUTS)
      expect(s.vaultsOf(poolAccount(l, [WSOL, MINT], [VAULT_SOL, VAULT_COIN]), coin)).toEqual({ coinVault: VAULT_COIN, quoteVault: VAULT_SOL, layout: l.name });
  });
  test("an unknown layout is never guessed", () => {
    expect(s.vaultsOf(poolAccount({ mints: [10, 42], vaults: [80, 112] }, [MINT, WSOL], [VAULT_COIN, VAULT_SOL]), coin)).toBeNull();
    expect(s.vaultsOf(poolAccount(PUMP, [MINT, key(11)], [VAULT_COIN, VAULT_SOL]), coin)).toBeNull();
    expect(s.vaultsOf({ data: ["", "base58"] }, coin)).toBeNull();
  });
  test("a vault counts only if it holds the expected coin", () => {
    expect(s.vaultAmount(vault(MINT, POOL, "10000000"), MINT)).toBe(10000000);
    expect(s.vaultAmount(vault(WSOL, POOL, "99"), MINT)).toBeNull();
  });
  test("holdings valued at CoinGecko's prices, compared with CoinGecko's figure", () => {
    const p = s.poolCheck(coin, 10000000, 99)!;
    // 10M x $0.001 + 99 SOL x $100 = $19,900 against $20,000: half a percent.
    expect(p.chainUsd).toBeCloseTo(19900, 6);
    expect(p.gap).toBeCloseTo(-0.005, 6);
    expect(s.poolCheck(coin, null, 99)).toBeNull();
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
    expect(s.lines({ coin: s.coinFromPool(gt()), mint: s.mintFacts(mintValue()), pool: "unknown", holders: h, at: 0 })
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
    const l = s.lines({ coin, mint: s.mintFacts(mintValue()), pool: s.poolCheck(coin, 10000000, 99), holders: { share: 30, holders: 2, poolLeftOut: true }, at: 0 });
    expect(l.map((x) => x.value)).toEqual([
      "No. Nobody can create more of this coin.",
      "No.",
      "30.0% of all coins (the pool itself left out).",
      "99 SOL and 10M CAT, about $19,900 at CoinGecko’s prices. CoinGecko shows $20,000: the two agree within 5%.",
      "1.0%. The rest is held outside it.", // 10M of 1,000M
    ]);
    expect(l.some((x) => x.warn)).toBe(false);
  });
  test("danger signs are flagged", () => {
    const l = s.lines({ coin, mint: s.mintFacts(mintValue({ mintAuthority: CREATOR, freezeAuthority: CREATOR, extensions: [{ extension: "permanentDelegate", state: { delegate: CREATOR } }] })), pool: s.poolCheck(coin, 1, 1), holders: { share: 72.5, holders: 10, poolLeftOut: true }, at: 0 });
    expect(l.filter((x) => x.warn).length).toBe(5);
    expect(l[0].value).toBe(`Yes. The address ${CREATOR.slice(0, 4)}…${CREATOR.slice(-4)} can still create more coins.`);
    expect(l[4].value).toContain("a 99% gap");
  });
  test("parts that could not be read say so, one by one", () => {
    const l = s.lines({ coin, mint: null, pool: null, holders: null, at: 0 });
    expect(l.map((x) => x.value)).toEqual(Array(3).fill("Could not read this from Solana just now."));
  });
  test("an exchange we cannot read is named plainly", () => {
    const l = s.lines({ coin, mint: s.mintFacts(mintValue()), pool: "unknown", holders: null, at: 0 });
    expect(l.at(-1)!.value).toContain("cannot be read on its own");
  });
  test("refusals by both free nodes read as plain words", () => {
    const l = s.lines({ coin, mint: null, pool: null, holders: null, errors: { holders: "solana-rpc.publicnode.com: refused; api.mainnet-beta.solana.com: busy" }, at: 0 });
    expect(l[1].value).toBe("The free public Solana nodes would not answer this just now. Try again later.");
  });
  test("a failed line says why", () => {
    const l = s.lines({ coin, mint: null, pool: null, holders: null, errors: { holders: "api.mainnet-beta.solana.com: no answer in time" }, at: 0 });
    expect(l[1].value).toBe("Could not read this from Solana just now (api.mainnet-beta.solana.com: no answer in time).");
  });
});

// A fake network: GeckoTerminal plus two Solana nodes that answer by method.
function network(opts: { firstNodeDown?: boolean; unknownLayout?: boolean; gtDown?: boolean; failMethod?: string; refuse?: Record<string, number> } = {}) {
  const calls: string[] = [];
  const fetchFn = async (url: string, init?: any) => {
    if (url.startsWith("https://api.geckoterminal.com/")) {
      calls.push("gt");
      return opts.gtDown ? new Response("", { status: 503 }) : Response.json(gt());
    }
    const body = JSON.parse(init.body);
    const node = url === s.RPCS[0] ? "node1" : "node2";
    calls.push(`${node}:${body.method}`);
    if (opts.firstNodeDown && node === "node1") return new Response("", { status: 429 });
    const refused = opts.refuse?.[`${node}:${body.method}`];
    if (refused) return new Response("", { status: refused });
    if (body.method === opts.failMethod) return Response.json({ jsonrpc: "2.0", id: 1, error: { code: -32005, message: "busy" } });
    const ok = (result: unknown) => Response.json({ jsonrpc: "2.0", id: 1, result });
    switch (body.method) {
      case "getAccountInfo":
        if (body.params[0] === POOL) return ok({ value: opts.unknownLayout ? poolAccount({ mints: [10, 42], vaults: [80, 112] }, [MINT, WSOL], [VAULT_COIN, VAULT_SOL]) : poolAccount(PUMP, [MINT, WSOL], [VAULT_COIN, VAULT_SOL]) });
        return ok({ value: mintValue() });
      case "getTokenLargestAccounts": return ok({ value: largest });
      case "getMultipleAccounts":
        if (body.params[0].length === 2 && body.params[0][1] === VAULT_SOL) return ok({ value: [vault(MINT, POOL, "10000000"), vault(WSOL, POOL, "99")] });
        return ok({ value: owners.map((o) => ({ data: { parsed: { info: { owner: o } } } })) });
    }
    return ok(null);
  };
  return { fetchFn: fetchFn as unknown as typeof fetch, calls };
}

describe("reading everything for one pool", () => {
  const run = (net: ReturnType<typeof network>) => s.checkOnSolana(POOL, net.fetchFn, () => 5, 0, true) as Promise<any>;
  test("the top-holders line is off by default and asks nothing", async () => {
    expect(s.HOLDERS_ENABLED).toBe(false);
    const net = network();
    const r: any = await s.checkOnSolana(POOL, net.fetchFn, () => 5, 0);
    expect(r.holders).toBeUndefined();
    expect(net.calls.some((c) => c.endsWith("getTokenLargestAccounts"))).toBe(false);
    expect(s.lines(r).some((l) => l.label.includes("biggest holders"))).toBe(false);
    expect(r.pool.layout).toBe("PumpSwap");
  });
  test("all parts read; read-only methods only", async () => {
    const net = network();
    const r = await run(net);
    expect(r.at).toBe(5);
    expect(r.mint.mintAuthority).toBeNull();
    expect(r.pool.gap).toBeCloseTo(-0.005, 6);
    expect(r.pool.layout).toBe("PumpSwap");
    expect(r.holders).toEqual({ share: 30, holders: 2, poolLeftOut: true });
    const methods = new Set(net.calls.filter((c) => c !== "gt").map((c) => c.split(":")[1]));
    expect([...methods].sort()).toEqual(["getAccountInfo", "getMultipleAccounts", "getTokenLargestAccounts"]);
  });
  test("a busy node gets a second try, then the other node is asked", async () => {
    const net = network({ firstNodeDown: true });
    const r = await run(net);
    expect(r.mint).not.toBeNull();
    expect(net.calls.filter((c) => c === "node1:getAccountInfo").length).toBe(4); // two questions, two tries each
    expect(net.calls).toContain("node2:getAccountInfo");
  });
  test("the biggest-holders question goes to the second node first", async () => {
    const net = network();
    await run(net);
    expect(net.calls.find((c) => c.endsWith("getTokenLargestAccounts"))).toBe("node2:getTokenLargestAccounts");
  });
  test("refusals are reported in plain words", async () => {
    const r = await run(network({ refuse: { "node1:getTokenLargestAccounts": 403, "node2:getTokenLargestAccounts": 429 } }));
    expect(r.holders).toBeNull();
    expect(r.errors.holders).toBe("solana-rpc.publicnode.com: busy; api.mainnet-beta.solana.com: refused");
  });
  test("an exchange we cannot lay out is reported as such, and nothing is guessed", async () => {
    const r = await run(network({ unknownLayout: true }));
    expect(r.pool).toBe("unknown");
    expect(r.holders.poolLeftOut).toBe(true); // the owner lookup still finds the pool
  });
  test("one failing call spoils only its own line", async () => {
    const r = await run(network({ failMethod: "getTokenLargestAccounts" }));
    expect(r.holders).toBeNull();
    expect(r.mint).not.toBeNull();
    expect(r.pool).not.toBeNull();
  });
  test("without CoinGecko's answer Solana is not asked", async () => {
    const net = network({ gtDown: true });
    expect(await run(net)).toEqual({ failed: true });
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
