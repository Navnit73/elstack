import { describe, expect, it } from "vitest";
import { START_STEPS, startProgress, type StartFacts } from "@/lib/gettingStarted";

const none: StartFacts = { hasLogo: false, hasPrices: false, hasCustomer: false, hasQuote: false, hasSent: false, hasInvoice: false };

describe("getting started checklist", () => {
  it("ticks each step from its own fact, in flow order", () => {
    const p = startProgress({ ...none, hasPrices: true, hasQuote: true });
    expect(p.steps.map((s) => s.done)).toEqual([false, true, false, true, false, false]);
    expect(p.done).toBe(2);
    expect(p.complete).toBe(false);
  });

  it("is complete only when every step is done", () => {
    const all = Object.fromEntries(START_STEPS.map((s) => [s.key, true])) as StartFacts;
    expect(startProgress(all)).toMatchObject({ done: START_STEPS.length, complete: true });
  });
});
