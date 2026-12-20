// Fixed-window rate limiter. Uses Upstash Redis REST when configured,
// otherwise an in-memory map (fine for dev and a single instance).
const mem = new Map<string, { count: number; reset: number }>();
const MEM_SWEEP_AT = 5_000;
export const rateLimitMemSize = () => mem.size; // for tests

export class RateLimitError extends Error {
  name = "RateLimitError";
  constructor() { super("Too many attempts. Please wait a minute and try again."); }
}

export async function rateLimit(key: string, max: number, windowSec: number): Promise<void> {
  const url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    const k = `rl:${key}:${Math.floor(Date.now() / 1000 / windowSec)}`;
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([["INCR", k], ["EXPIRE", k, String(windowSec)]]),
      cache: "no-store",
    });
    if (res.ok) {
      const [[, count]] = (await res.json()).map((r: { result: number }) => [null, r.result]);
      if (count > max) throw new RateLimitError();
      return;
    }
    // Redis down: fall through to memory rather than locking users out.
  }
  const now = Date.now();
  // Keys are per IP/email/user and never come back on their own; drop expired ones so the map can't grow without bound.
  if (mem.size >= MEM_SWEEP_AT) for (const [k, v] of mem) if (v.reset < now) mem.delete(k);
  const e = mem.get(key);
  if (!e || e.reset < now) { mem.set(key, { count: 1, reset: now + windowSec * 1000 }); return; }
  if (++e.count > max) throw new RateLimitError();
}
