import { describe, expect, it, vi } from "vitest";
import { rateLimit, rateLimitMemSize, RateLimitError } from "@/lib/rate-limit";

describe("in-memory rate limit", () => {
  it("blocks past the limit and forgets expired keys instead of growing forever", async () => {
    await rateLimit("login:1.2.3.4", 2, 60);
    await rateLimit("login:1.2.3.4", 2, 60);
    await expect(rateLimit("login:1.2.3.4", 2, 60)).rejects.toBeInstanceOf(RateLimitError);

    vi.useFakeTimers();
    for (let i = 0; i < 6_000; i++) await rateLimit(`ip:${i}`, 5, 1);
    vi.advanceTimersByTime(2_000); // every window above has expired
    await rateLimit("ip:new", 5, 1);
    vi.useRealTimers();
    expect(rateLimitMemSize()).toBeLessThan(10);
  });
});
