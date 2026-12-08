// Door lock: POST only, with the scheduler's own secret header. Fails closed.
const MIN_SECRET_LENGTH = 32;
export const SECRET_HEADER = "x-collector-secret";

const digest = async (text: string): Promise<Uint8Array> =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));

// Compare fixed-length digests so neither content nor length leaks through timing.
const sameDigest = (a: Uint8Array, b: Uint8Array): boolean =>
  a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0;

const refuse = (status: number): Response => Response.json({ status: "error" }, { status });

/** Returns the refusal to send, or null when the caller may proceed. */
export async function gate(req: Request, secret: string | undefined): Promise<Response | null> {
  if (req.method !== "POST") return refuse(405);
  const given = req.headers.get(SECRET_HEADER);
  if (!secret || secret.length < MIN_SECRET_LENGTH || !given) return refuse(401);
  return sameDigest(await digest(given), await digest(secret)) ? null : refuse(401);
}
