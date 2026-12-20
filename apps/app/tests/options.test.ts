import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Types } from "mongoose";
import { Quote } from "@/models/Quote";
import { startDb, stopDb } from "./setup-db";
import { User } from "@/models/User";
import { createOrganization } from "@/server/services/onboarding";
import { createQuote, saveQuote, markSent, decide, totalsFor, QuoteClosedError } from "@/server/services/quotes";
import { quotesRepo } from "@/server/repositories/quotes";
import type { QuoteSaveInput } from "@/lib/validators";

let A: { orgId: string; userId: string };
let org: Awaited<ReturnType<typeof createOrganization>>;

beforeAll(async () => {
  await startDb();
  const u = await User.create({ email: "opt@example.com" });
  org = await createOrganization(String(u._id), { businessName: "Options Co", trades: ["roofing"], currency: "USD", taxRateBps: 0 });
  A = { orgId: String(org._id), userId: String(u._id) };
});
afterAll(stopDb);

const id = () => new Types.ObjectId().toString();
const line = (description: string, unitPrice: number, optional = false) => ({ _id: id(), description, qty: 1, unit: "ea" as const, unitCost: 0, unitPrice, markupBps: 0, taxable: true, optional, selected: false, photoUrls: [] });
const shared = { title: "Roof", discount: { type: "percent" as const, value: 0 }, deposit: { type: "percent" as const, value: 1000 }, taxRateBps: 1000, layout: "classic" as const };

function threeOptions(): QuoteSaveInput {
  return {
    ...shared,
    sections: [],
    options: [
      { _id: id(), name: "Good", sections: [{ _id: id(), title: "Roof", items: [line("3-tab shingles", 800000)] }] },
      { _id: id(), name: "Better", sections: [{ _id: id(), title: "Roof", items: [line("Architectural shingles", 1000000), line("Gutter guards", 50000, true)] }] },
      { _id: id(), name: "Best", sections: [{ _id: id(), title: "Roof", items: [line("Metal roof", 2000000)] }] },
    ],
  };
}

describe("good / better / best options", () => {
  it("stores each option with its own totals and shows the first option as the headline", async () => {
    const q = await createQuote(A, org.toObject());
    const input = threeOptions();
    const saved = await saveQuote(A, String(q._id), input);
    expect(saved!.options).toHaveLength(3);
    // shared tax 10% and deposit 10% apply to every option
    expect(saved!.options[0].totals!.total).toBe(880000);
    expect(saved!.options[2].totals!.total).toBe(2200000);
    // lists, dashboard and the version snapshot read sections/totals: they show the first option
    expect(saved!.sections[0].items[0].description).toBe("3-tab shingles");
    expect(saved!.totals!.total).toBe(880000);
    expect(saved!.options[1].totals!.total).toBe(totalsFor({ ...input, sections: input.options![1].sections }).total);
  });

  it("drops options when fewer than two are sent, keeping the plain sections", async () => {
    const q = await createQuote(A, org.toObject());
    const input = threeOptions();
    await saveQuote(A, String(q._id), input);
    const single = { ...shared, sections: input.options![1].sections, options: [] };
    const saved = await saveQuote(A, String(q._id), single);
    expect(saved!.options).toHaveLength(0);
    expect(saved!.sections[0].items[0].description).toBe("Architectural shingles");
  });

  it("snapshots every option when the quote is sent", async () => {
    const q = await createQuote(A, org.toObject());
    await saveQuote(A, String(q._id), threeOptions());
    await markSent(A, String(q._id), {});
    const sent = await Quote.findById(q._id).lean(); // reads skip snapshots, so check the stored document
    expect(sent!.versions.at(-1)!.options).toHaveLength(3);
  });

  it("accepts the option the customer picked, with its ticked add-ons", async () => {
    const q = await createQuote(A, org.toObject());
    const input = threeOptions();
    await saveQuote(A, String(q._id), input);
    await markSent(A, String(q._id), {});
    const better = input.options![1];
    const addOn = better.sections[0].items[1]._id!;

    await expect(decide(q.publicToken, { decision: "accept", name: "Jane", selectedOptionalIds: [] }, {})).rejects.toBeInstanceOf(QuoteClosedError);
    await expect(decide(q.publicToken, { decision: "accept", name: "Jane", selectedOptionalIds: [], selectedOptionId: id() }, {})).rejects.toBeInstanceOf(QuoteClosedError);

    const accepted = await decide(q.publicToken, { decision: "accept", name: "Jane", selectedOptionalIds: [addOn], selectedOptionId: better._id }, {});
    expect(String(accepted.selectedOptionId)).toBe(better._id);
    expect(accepted.sections[0].items[0].description).toBe("Architectural shingles");
    expect(accepted.totals!.total).toBe(1155000); // (1,000,000 + 50,000 add-on) + 10% tax
  });

  it("keeps the acceptance when the contractor saves again without changing the chosen option", async () => {
    const q = await createQuote(A, org.toObject());
    const input = threeOptions();
    await saveQuote(A, String(q._id), input);
    await markSent(A, String(q._id), {});
    const better = input.options![1];
    await decide(q.publicToken, { decision: "accept", name: "Jane", selectedOptionalIds: [better.sections[0].items[1]._id!], selectedOptionId: better._id }, {});

    // the builder reloads options from the server, so the ticked add-on comes back selected
    const fresh = await quotesRepo.get(A, String(q._id));
    const options = JSON.parse(JSON.stringify(fresh!.options)).map((o: { _id: string; name: string; sections: QuoteSaveInput["sections"] }) => ({ _id: o._id, name: o.name, sections: o.sections }));
    // the builder sends the full quote, including the text blocks; keep them so only the title changes
    const resaved = await saveQuote(A, String(q._id), {
      ...shared, title: "Roof (renamed)", sections: [], options,
      intro: fresh!.intro ?? undefined, terms: fresh!.terms ?? undefined, exclusions: fresh!.exclusions ?? undefined,
      warranty: fresh!.warranty ?? undefined, customerNotes: fresh!.customerNotes ?? undefined, internalNotes: fresh!.internalNotes ?? undefined,
    });
    expect(resaved!.status).toBe("accepted");
    expect(resaved!.signature?.name).toBe("Jane");
    expect(resaved!.totals!.total).toBe(1155000);
  });
});
