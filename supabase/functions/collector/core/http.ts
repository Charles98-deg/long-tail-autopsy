// The only place the CoinGecko key is used. It travels in one header, never in a
// URL, a log or a returned value. Amendment item 20: an unreadable body is a
// failed request. Back off on 429; never work around the limit.
const BASE = "https://pro-api.coingecko.com/api/v3";
const MAX_ATTEMPTS = 3;
const REQUEST_TIMEOUT_MS = 15_000;
const MIN_REMAINING_MS = 20_000;
const MIN_REMAINING_PAIR_MS = 5_000; // finish a pair already half paid for

export type CgDeps = {
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  sleep: (ms: number) => Promise<void>;
  remainingMs: () => number;
  /** Counts one call against the daily cap; false means the cap is reached. */
  reserveCall: (completesPair: boolean) => Promise<boolean>;
  /** Stores one try (private tables). A failure here must stop the run. */
  record: (r: CgRecord) => Promise<void>;
  log: (line: string) => void;
};

export type CgRecord = {
  url: string;
  endpoint: string;
  status: number; // 0 when no answer came back
  body: Uint8Array | null;
  fetchedAt: Date;
};

export type CgResult =
  | { ok: true; status: 200; url: string; body: Uint8Array; attempts: number }
  | {
    ok: false;
    reason: "cap" | "deadline" | "rate_limited" | "http" | "network" | "bad_body";
    status: number;
    url: string;
    attempts: number;
  };

type Attempt = { status: number; body: Uint8Array | null } & (
  | { ok: true }
  | { ok: false; reason: "http" | "network" | "bad_body"; retry: boolean; waitMs: number }
);

function buildUrl(path: string, params: Record<string, string | number>): string {
  // No dots, percent signs, "?" or "#": the path cannot climb or grow a query.
  if (!/^\/(?!\/)[A-Za-z0-9_\/,-]+$/.test(path)) throw new Error("bad path");
  const query = new URLSearchParams(
    Object.entries(params).map(([k, v]) => [k, String(v)]),
  ).toString();
  return `${BASE}${path}${query ? `?${query}` : ""}`;
}

// Addresses are cut off so that control pools never appear in the logs (item 6).
const endpointOf = (path: string): string =>
  path.replace(/\/multi\/.*/, "/multi").replace(/[A-Za-z0-9]{25,}/g, ":address");

// An onchain answer without "data" is unreadable, not a list of missing pools.
function readable(path: string, body: Uint8Array): boolean {
  try {
    const json = JSON.parse(new TextDecoder().decode(body));
    if (typeof json !== "object" || json === null || Array.isArray(json)) return false;
    return !path.startsWith("/onchain/") || (typeof json.data === "object" && json.data !== null);
  } catch {
    return false;
  }
}

function retryAfterMs(header: string | null): number {
  if (!header) return 0;
  const seconds = Number(header);
  const ms = Number.isNaN(seconds) ? Date.parse(header) - Date.now() : seconds * 1000;
  return ms > 0 ? ms : 0;
}

async function attemptOnce(path: string, url: string, key: string, deps: CgDeps): Promise<Attempt> {
  try {
    const res = await deps.fetch(url, {
      headers: { "x-cg-pro-api-key": key, accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(Math.max(1000, Math.min(REQUEST_TIMEOUT_MS, deps.remainingMs()))),
    });
    const status = res.status;
    const body = new Uint8Array(await res.arrayBuffer());
    if (status !== 200) {
      const retry = status === 429 || status >= 500;
      const waitMs = retryAfterMs(res.headers.get("retry-after"));
      return { ok: false, reason: "http", status, body, retry, waitMs };
    }
    if (!readable(path, body)) return { ok: false, reason: "bad_body", status, body, retry: true, waitMs: 0 };
    return { ok: true, status, body };
  } catch {
    // The error object is dropped on purpose: it must not reach a log.
    return { ok: false, reason: "network", status: 0, body: null, retry: true, waitMs: 0 };
  }
}

export function makeCgClient(apiKey: string, deps: CgDeps) {
  if (!apiKey) throw new Error("API key is not set");

  let rateLimited = false; // once a 429 cannot be waited out, this run asks nothing more

  return async function get(
    path: string,
    params: Record<string, string | number>,
    opts: { completesPair?: boolean } = {},
  ): Promise<CgResult> {
    const url = buildUrl(path, params);
    const endpoint = endpointOf(path);
    for (let attempt = 1;; attempt++) {
      const made = attempt - 1;
      const room = opts.completesPair ? MIN_REMAINING_PAIR_MS : MIN_REMAINING_MS;
      if (rateLimited) return { ok: false, reason: "rate_limited", status: 0, url, attempts: made };
      if (deps.remainingMs() < room) {
        return { ok: false, reason: "deadline", status: 0, url, attempts: made };
      }
      // Item 21 allows one call past the cap for a pair, never its retries.
      if (!(await deps.reserveCall(attempt === 1 && opts.completesPair === true))) {
        return { ok: false, reason: "cap", status: 0, url, attempts: made };
      }
      const result = await attemptOnce(path, url, apiKey, deps);
      await deps.record({ url, endpoint, status: result.status, body: result.body, fetchedAt: new Date() });
      if (result.ok) return { ok: true, status: 200, url, body: result.body!, attempts: attempt };

      deps.log(`cg ${endpoint} status=${result.status} ${result.reason} attempt=${attempt}`);
      const failed = { ok: false as const, reason: result.reason, status: result.status, url, attempts: attempt };
      if (!result.retry || attempt >= MAX_ATTEMPTS) {
        rateLimited ||= result.status === 429;
        return failed;
      }

      const waitMs = Math.max(1000 * 2 ** (attempt - 1), result.waitMs);
      if (deps.remainingMs() - waitMs < room) {
        rateLimited ||= result.status === 429;
        return { ...failed, reason: "deadline", status: 0 };
      }
      await deps.sleep(waitMs);
    }
  };
}
