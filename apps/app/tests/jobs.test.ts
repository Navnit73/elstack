import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startDb, stopDb, onTeamPlan } from "./setup-db";
import { User } from "@/models/User";
import { Quote } from "@/models/Quote";
import { Organization } from "@/models/Organization";
import { createOrganization } from "@/server/services/onboarding";
import { createQuote, markSent, decide } from "@/server/services/quotes";
import { customersRepo } from "@/server/repositories/customers";
import { runJobs } from "@/server/services/jobs";
import type { Email } from "@/lib/email";

const DAY = 86_400_000;
let ctx: { orgId: string; userId: string };
let org: Awaited<ReturnType<typeof createOrganization>>;
let outbox: Email[];
const send = async (e: Email) => { outbox.push(e); };

beforeAll(async () => {
  await startDb();
  const u = await User.create({ email: "jobs@example.com" });
  org = await createOrganization(String(u._id), { businessName: "Jobs Co", trades: ["painting"], currency: "USD", taxRateBps: 0 });
  await onTeamPlan(org._id);
  ctx = { orgId: String(org._id), userId: String(u._id) };
});
afterAll(stopDb);
beforeEach(async () => {
  outbox = [];
  await Quote.deleteMany({});
  await Organization.updateOne({ _id: org._id }, { $set: { followUpsEnabled: true } });
});

/** A quote sent `daysAgo` days ago to a customer with an email, valid for `validDays` from now. */
async function sentQuote(daysAgo: number, validDays = 30, email: string | null = "pat@example.com") {
  const c = await customersRepo.create(ctx, { name: "Pat Lee", email: email ?? undefined });
  const q = await createQuote(ctx, org.toObject(), { customerId: String(c._id) });
  await markSent(ctx, String(q._id), {});
  await Quote.updateOne({ _id: q._id }, { $set: { sentAt: new Date(Date.now() - daysAgo * DAY), validUntil: new Date(Date.now() + validDays * DAY) } });
  return q;
}

describe("automatic follow-ups", () => {
  it("emails the customer on day 3 and day 7, once each", async () => {
    const q = await sentQuote(0);
    const at = (d: number) => new Date(Date.now() + d * DAY + 60_000);

    expect((await runJobs({ now: at(2), send })).followUps).toBe(0);
    expect((await runJobs({ now: at(3), send })).followUps).toBe(1);
    expect((await runJobs({ now: at(3), send })).followUps).toBe(0); // same day again: nothing new
    expect((await runJobs({ now: at(7), send })).followUps).toBe(1);
    expect((await runJobs({ now: at(20), send })).followUps).toBe(0); // only two reminders
    expect(outbox.map((e) => e.to)).toEqual(["pat@example.com", "pat@example.com"]);
    expect(outbox[0].subject).toMatch(/^Checking in/);
    expect(outbox[1].subject).toMatch(/^Following up/);
    expect(outbox[0].html).toContain(`/q/${q.publicToken}`);
  });

  it("never sends the same reminder twice when two runs overlap", async () => {
    await sentQuote(4);
    const [a, b] = await Promise.all([runJobs({ send }), runJobs({ send })]);
    expect(a.followUps + b.followUps).toBe(1);
    expect(outbox).toHaveLength(1);
  });

  it("skips customers without email, answered quotes and orgs that turned follow-ups off", async () => {
    await sentQuote(4, 30, null);
    const answered = await sentQuote(4);
    await decide(answered.publicToken, { decision: "decline", selectedOptionalIds: [] }, {});
    expect((await runJobs({ send })).followUps).toBe(0);

    await sentQuote(4);
    await Organization.updateOne({ _id: org._id }, { $set: { followUpsEnabled: false } });
    expect((await runJobs({ send })).followUps).toBe(0);
    expect(outbox).toHaveLength(0);
  });

  it("starts over when the quote is sent again", async () => {
    const q = await sentQuote(4);
    await runJobs({ send });
    await markSent(ctx, String(q._id), {});
    expect((await Quote.findById(q._id).lean())!.followUpsSent).toBe(0);
  });

  it("retries a reminder whose email failed", async () => {
    await sentQuote(4);
    const failing = async () => { throw new Error("smtp down"); };
    expect((await runJobs({ send: failing })).followUps).toBe(0);
    expect((await runJobs({ send })).followUps).toBe(1);
  });
});

describe("expiry", () => {
  it("expires open quotes past their valid-until date and logs it", async () => {
    const old = await sentQuote(40, -1);
    const fresh = await sentQuote(1, 10);
    const r = await runJobs({ send });
    expect(r.expired).toBe(1);
    expect((await Quote.findById(old._id).lean())!.status).toBe("expired");
    expect((await Quote.findById(fresh._id).lean())!.status).toBe("sent");
    expect(outbox).toHaveLength(0); // expired quotes get no reminders
  });
});
