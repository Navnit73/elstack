import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { startDb, stopDb, onTeamPlan } from "./setup-db";
import { User } from "@/models/User";
import { Quote } from "@/models/Quote";
import { Invoice } from "@/models/Invoice";
import { Organization } from "@/models/Organization";
import { createOrganization } from "@/server/services/onboarding";
import { createQuote } from "@/server/services/quotes";
import { customersRepo } from "@/server/repositories/customers";
import { buildIcs, calendarFeed, resetCalendarToken, isPrivateAddress, assertPublicUrl, signWebhook, emitWebhooks, addWebhook, quickbooksInvoiceRows, customerRows, IntegrationError } from "@/server/services/integrations";
import { toCsv } from "@/lib/csv";

let A: { orgId: string; userId: string }, B: { orgId: string; userId: string };
let orgA: Awaited<ReturnType<typeof createOrganization>>;

beforeAll(async () => {
  await startDb();
  const [u, v] = await User.create([{ email: "int-a@example.com" }, { email: "int-b@example.com" }]);
  orgA = await createOrganization(String(u._id), { businessName: "Hooks; Co", trades: ["general"], currency: "USD", taxRateBps: 0 });
  const orgB = await createOrganization(String(v._id), { businessName: "Other", trades: ["general"], currency: "USD", taxRateBps: 0 });
  await onTeamPlan(orgA._id);
  await onTeamPlan(orgB._id);
  A = { orgId: String(orgA._id), userId: String(u._id) };
  B = { orgId: String(orgB._id), userId: String(v._id) };
});
afterAll(stopDb);

describe("calendar feed", () => {
  it("writes valid all-day iCalendar events with escaped text", () => {
    const ics = buildIcs("Hooks; Co", [{ uid: "q1", date: new Date("2026-12-31T00:00:00Z"), title: "Quote Q-1 expires: Deck, rails; stairs" }], new Date("2026-12-01T10:00:00Z"));
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101");
    expect(ics).toContain("SUMMARY:Quote Q-1 expires: Deck\\, rails\\; stairs");
    expect(ics).toContain("X-WR-CALNAME:Hooks\\; Co");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("serves only its own org's open quotes and unpaid invoices, by token", async () => {
    const q = await createQuote(A, orgA.toObject());
    await Quote.updateOne({ _id: q._id }, { $set: { status: "sent", validUntil: new Date("2027-01-15T00:00:00Z") } });
    await Invoice.create({ organizationId: A.orgId, number: "INV-9", title: "Deck", status: "sent", totals: { total: 1000 }, dueDate: new Date("2027-01-20T00:00:00Z"), publicToken: "c".repeat(24) });
    await Invoice.create({ organizationId: B.orgId, number: "INV-OTHER", status: "sent", totals: { total: 1000 }, dueDate: new Date("2027-01-21T00:00:00Z"), publicToken: "d".repeat(24) });

    expect(await calendarFeed("x".repeat(30), "https://app")).toBeNull();
    const token = await resetCalendarToken(A);
    const ics = (await calendarFeed(token, "https://app"))!;
    expect(ics).toContain(`Quote ${q.number} expires`);
    expect(ics).toContain("Invoice INV-9 due: Deck");
    expect(ics).not.toContain("INV-OTHER");

    const fresh = await resetCalendarToken(A);
    expect(await calendarFeed(token, "https://app")).toBeNull(); // reset kills the old link
    expect(await calendarFeed(fresh, "https://app")).not.toBeNull();
  });
});

describe("webhook safety", () => {
  it("recognizes private and internal addresses", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.5", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1"]) expect(isPrivateAddress(ip), ip).toBe(true);
    for (const ip of ["93.184.216.34", "1.1.1.1", "2606:4700::1111"]) expect(isPrivateAddress(ip), ip).toBe(false);
  });

  it("only accepts https URLs that resolve to public addresses", async () => {
    const resolveTo = (ips: string[]) => async () => ips;
    await expect(assertPublicUrl("http://hooks.example.com/x", resolveTo(["93.184.216.34"]))).rejects.toThrow(/https/);
    await expect(assertPublicUrl("https://internal.example.com/x", resolveTo(["10.0.0.5"]))).rejects.toBeInstanceOf(IntegrationError);
    await expect(assertPublicUrl("https://mixed.example.com/x", resolveTo(["93.184.216.34", "127.0.0.1"]))).rejects.toBeInstanceOf(IntegrationError);
    await expect(assertPublicUrl("https://[::1]/x")).rejects.toBeInstanceOf(IntegrationError);
    await expect(assertPublicUrl("https://user:pw@hooks.example.com/x", resolveTo(["93.184.216.34"]))).rejects.toThrow(/username/);
    expect((await assertPublicUrl("https://hooks.example.com/catch", resolveTo(["93.184.216.34"]))).hostname).toBe("hooks.example.com");
  });

  it("signs the body so receivers can verify it", () => {
    const sig = signWebhook("whsec_test", '{"a":1}', 1700000000);
    expect(sig).toBe(`t=1700000000,v1=${createHmac("sha256", "whsec_test").update('1700000000.{"a":1}').digest("hex")}`);
  });
});

describe("webhook delivery", () => {
  it("sends subscribed events to the org's hooks only, and records the result", async () => {
    await addWebhook(A, "https://93.184.216.34/catch", ["quote.accepted"]);
    await Organization.updateOne({ _id: B.orgId }, { $push: { webhooks: { url: "https://93.184.216.35/b", secret: "s", events: ["quote.accepted"] } } });
    const q = await createQuote(A, orgA.toObject());
    const sent: { url: string; body: string; sig: string }[] = [];
    const send = async (url: string, init: RequestInit) => { sent.push({ url, body: String(init.body), sig: (init.headers as Record<string, string>)["X-QuoteEasily-Signature"] }); return { status: 200 }; };

    expect(await emitWebhooks(A.orgId, "quote", q._id, "sent", send)).toBe(0); // not subscribed
    expect(await emitWebhooks(A.orgId, "quote", q._id, "accepted", send)).toBe(1);
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toBe("https://93.184.216.34/catch");
    const payload = JSON.parse(sent[0].body);
    expect(payload).toMatchObject({ type: "quote.accepted", data: { quoteId: String(q._id), number: q.number } });
    const hook = (await Organization.findById(A.orgId).lean())!.webhooks[0];
    expect(sent[0].sig).toBe(signWebhook(hook.secret, sent[0].body, Number(sent[0].sig.slice(2, 12))));
    expect(hook.lastStatus).toBe(200);

    await emitWebhooks(A.orgId, "quote", q._id, "accepted", async () => { throw new Error("connect refused"); });
    expect((await Organization.findById(A.orgId).lean())!.webhooks[0].lastError).toBe("connect refused");
  });

  it("refuses unsafe or excessive hooks", async () => {
    await expect(addWebhook(B, "https://127.0.0.1/x", ["quote.sent"])).rejects.toBeInstanceOf(IntegrationError);
    await expect(addWebhook(B, "https://93.184.216.34/x", [])).rejects.toThrow(/at least one event/);
  });
});

describe("QuickBooks and customer exports", () => {
  it("writes one row per invoice line, skips void invoices, and neutralizes formulas", async () => {
    const c = await customersRepo.create(A, { name: "=HYPERLINK(\"x\")", email: "a@b.co" });
    await Invoice.create({ organizationId: A.orgId, number: "INV-QB", customerId: c._id, title: "Bath", status: "sent", taxRateBps: 825, totals: { total: 0 }, publicToken: "e".repeat(24),
      sections: [{ title: "Tile", items: [{ description: "Floor tile", qty: 2.5, unit: "sqft", unitPrice: 1000, taxable: true }, { description: "Labor", qty: 1, unit: "hr", unitPrice: 8000, taxable: false }] }] });
    await Invoice.create({ organizationId: A.orgId, number: "INV-VOID", status: "void", totals: { total: 0 }, publicToken: "f".repeat(24), sections: [{ title: "X", items: [{ description: "Nope", qty: 1, unitPrice: 1 }] }] });

    const { header, rows } = await quickbooksInvoiceRows(A);
    const mine = rows.filter((r) => r[0] === "INV-QB");
    expect(mine).toHaveLength(2);
    expect(mine[0].slice(5, 12)).toEqual(["Tile", "Floor tile", 2.5, "10.00", "25.00", "Y", "8.25%"]);
    expect(rows.some((r) => r[0] === "INV-VOID")).toBe(false);
    expect(toCsv(header, mine).split("\n")[1]).toContain(`"'=HYPERLINK(""x"")"`);

    expect((await customerRows(B)).rows.some((r) => r[2] === "a@b.co")).toBe(false);
  });
});
