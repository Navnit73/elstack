import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startDb, stopDb } from "./setup-db";
import { User } from "@/models/User";
import { createOrganization } from "@/server/services/onboarding";
import { createQuote, decide, markSent, saveQuote } from "@/server/services/quotes";
import { restoreVersion } from "@/server/services/library";
import { createInvoiceFromQuote } from "@/server/services/invoices";
import { quotesRepo } from "@/server/repositories/quotes";
import { activityRepo } from "@/server/repositories/activity";
import type { QuoteSaveInput } from "@/lib/validators";

let A: { orgId: string; userId: string }, B: { orgId: string; userId: string };
let orgA: Awaited<ReturnType<typeof createOrganization>>;

const line = (description: string, unitPrice: number) => ({
  description, qty: 1, unit: "ea" as const, unitCost: Math.round(unitPrice / 2), unitPrice, markupBps: 10000, taxable: true, optional: false, selected: false, photoUrls: [],
});
const input = (title: string, price: number, text: string): QuoteSaveInput => ({
  title, sections: [{ title: "Scope", items: [line("Panel upgrade", price)] }],
  discount: { type: "percent", value: 0 }, deposit: { type: "percent", value: 2500 }, taxRateBps: 825, layout: "classic",
  intro: `${text} intro`, terms: `${text} terms`, exclusions: `${text} exclusions`, warranty: `${text} warranty`,
});

beforeAll(async () => {
  await startDb();
  const [ua, ub] = await User.create([{ email: "ver-a@example.com" }, { email: "ver-b@example.com" }]);
  orgA = await createOrganization(String(ua._id), { businessName: "Version Electric", trades: ["electrical"], currency: "USD", taxRateBps: 825 });
  const orgB = await createOrganization(String(ub._id), { businessName: "Version Roofing", trades: ["roofing"], currency: "USD", taxRateBps: 0 });
  A = { orgId: String(orgA._id), userId: String(ua._id) };
  B = { orgId: String(orgB._id), userId: String(ub._id) };
});
afterAll(stopDb);

describe("quote version history", () => {
  it("restores the scope and legal text the customer saw", async () => {
    const q = await createQuote(A, orgA.toObject());
    const id = String(q._id);
    await saveQuote(A, id, input("First", 100000, "first"));
    await markSent(A, id, { channel: "email" });

    const afterFirst = await quotesRepo.get(A, id);
    await saveQuote(A, id, input("Second", 200000, "second"), afterFirst!.editRev);
    await markSent(A, id, { channel: "email" });

    const history = await quotesRepo.versionList(A, id);
    expect(history!.versions?.map((v) => v.version)).toEqual([1, 2]);

    const restored = await restoreVersion(A, id, 1);
    expect(restored.sections[0].items[0].unitPrice).toBe(100000);
    expect(restored.intro).toBe("first intro");
    expect(restored.terms).toBe("first terms");
    expect(restored.exclusions).toBe("first exclusions");
    expect(restored.warranty).toBe("first warranty");
    expect(restored.totals?.subtotal).toBe(100000);
    expect(restored.editRev).toBeGreaterThan(afterFirst!.editRev);

    const log = await activityRepo.forEntity(A, id);
    expect(log.some((a) => a.action === "version_restored")).toBe(true);
  });

  it("clears an acceptance when an earlier version is restored", async () => {
    const q = await createQuote(A, orgA.toObject());
    const id = String(q._id);
    await saveQuote(A, id, input("V1", 50000, "v1"));
    await markSent(A, id, { channel: "email" });
    const accepted = await decide(q.publicToken, {
      decision: "accept", name: "Pat Customer", selectedOptionalIds: [],
      signature: "data:image/png;base64,iVBORw0KGgo=",
    }, { ip: "203.0.113.9", ua: "test" });
    expect(accepted.status).toBe("accepted");
    expect(accepted.signature?.at).toBeTruthy();

    const restored = await restoreVersion(A, id, 1);
    expect(restored.status).toBe("sent");
    expect(restored.signature?.at).toBeUndefined();
    expect(restored.acceptedAt).toBeUndefined();
    const log = await activityRepo.forEntity(A, id);
    expect(log.some((a) => a.action === "signature_cleared")).toBe(true);
  });

  it("clears a signature when customer-facing legal text changes", async () => {
    const q = await createQuote(A, orgA.toObject());
    const id = String(q._id);
    const base = input("Signable", 40000, "v1");
    await saveQuote(A, id, base);
    await markSent(A, id, { channel: "email" });
    await decide(q.publicToken, { decision: "accept", name: "Pat", selectedOptionalIds: [], signature: "data:image/png;base64,iVBORw0KGgo=" }, {});

    const current = await quotesRepo.get(A, id);
    await saveQuote(A, id, { ...base, exclusions: "Now excludes permit fees." }, current!.editRev);
    const after = await quotesRepo.get(A, id);
    expect(after!.status).toBe("sent");
    expect(after!.signature?.at).toBeUndefined();
    const log = await activityRepo.forEntity(A, id);
    expect(log.some((a) => a.action === "signature_cleared")).toBe(true);
  });

  it("clears a signature when the job site changes", async () => {
    const q = await createQuote(A, orgA.toObject());
    const id = String(q._id);
    const base = input("Site", 70000, "site");
    await saveQuote(A, id, base);
    await markSent(A, id, { channel: "email" });
    await decide(q.publicToken, { decision: "accept", name: "Pat", selectedOptionalIds: [], signature: "data:image/png;base64,iVBORw0KGgo=" }, {});

    const current = await quotesRepo.get(A, id);
    await saveQuote(A, id, { ...base, jobAddress: { line1: "1 New Road", city: "Austin", region: "TX", postalCode: "78701" } }, current!.editRev);
    const after = await quotesRepo.get(A, id);
    expect(after!.status).toBe("sent");
    expect(after!.signature?.at).toBeUndefined();
  });

  it("restores a declined quote and reopens it on the next send", async () => {
    const q = await createQuote(A, orgA.toObject());
    const id = String(q._id);
    await saveQuote(A, id, input("Declined", 60000, "first"));
    await markSent(A, id, { channel: "email" });
    const declined = await decide(q.publicToken, { decision: "decline", reason: "Too expensive", selectedOptionalIds: [] }, {});
    expect(declined.status).toBe("declined");

    const restored = await restoreVersion(A, id, 1);
    expect(restored.status).toBe("declined"); // still declined until it is sent again
    const reopened = await markSent(A, id, { channel: "email" });
    expect(reopened!.status).toBe("sent");
    expect(reopened!.declinedAt).toBeUndefined();
    expect(reopened!.version).toBe(2);
  });

  it("refuses to restore an invoiced quote and never crosses orgs", async () => {
    const q = await createQuote(A, orgA.toObject());
    const id = String(q._id);
    await saveQuote(A, id, input("Billable", 30000, "billable"));
    await markSent(A, id, { channel: "email" });
    await decide(q.publicToken, { decision: "accept", name: "Pat", selectedOptionalIds: [], signature: "data:image/png;base64,iVBORw0KGgo=" }, {});
    await createInvoiceFromQuote(A, id);

    await expect(restoreVersion(A, id, 1)).rejects.toThrow(/locked/i);
    await expect(restoreVersion(B, id, 1)).rejects.toThrow(/not found/i);
  });
});
