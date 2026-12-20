import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/auth/redirect";
import { authConfig, SESSION_MAX_AGE } from "@/lib/auth/config";

describe("safeNext", () => {
  it("keeps same-site paths and queries", () => {
    expect(safeNext("/quotes/1?tab=a")).toBe("/quotes/1?tab=a");
    expect(safeNext("https://app.elstacks.com/dashboard?x=1")).toBe("/dashboard?x=1"); // Auth.js sends a full URL
  });
  it("rejects anything that could leave the site", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "\\\\evil.com", "evil.com", "javascript:alert(1)", "/\n/evil.com", "", undefined, null, 5]) {
      expect(safeNext(bad)).toBeUndefined();
    }
  });
  it("collapses repeated leading slashes in a full URL", () => {
    expect(safeNext("https://x.com//evil.com")).toBe("/evil.com");
  });
});

describe("session policy", () => {
  it("expires after 24 hours", () => {
    expect(SESSION_MAX_AGE).toBe(86_400);
    expect(authConfig.session.maxAge).toBe(86_400);
    expect(authConfig.jwt.maxAge).toBe(86_400);
  });
});

describe("authorized()", () => {
  const authorized = authConfig.callbacks.authorized as (a: { auth: { user?: object } | null; request: { nextUrl: URL } }) => unknown;
  const call = (path: string, user = false) => authorized({ auth: user ? { user: {} } : null, request: { nextUrl: new URL(`https://app.elstacks.com${path}`) } });

  it("sends signed-out page requests to login", () => {
    expect(call("/dashboard")).toBe(false);
    expect(call("/subscribe")).toBe(false);
    expect(call("/onboarding")).toBe(false);
  });
  it("answers signed-out API calls with 401 JSON", async () => {
    const res = call("/api/notifications") as Response;
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
  });
  it("leaves public routes open", () => {
    for (const p of ["/login", "/signup", "/q/abc", "/api/health", "/api/payments/webhook", "/api/auth/session", "/invite/t", "/session-ended"]) expect(call(p)).toBe(true);
  });
  it("lets signed-in users through, and bounces them off login/signup", () => {
    expect(call("/dashboard", true)).toBe(true);
    const r = call("/login", true) as Response;
    expect(r.status).toBe(302);
    expect(new URL(r.headers.get("location")!).pathname).toBe("/dashboard");
    expect(new URL((call("/signup?callbackUrl=/quotes", true) as Response).headers.get("location")!).pathname).toBe("/quotes");
  });
});
