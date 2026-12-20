import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startDb, stopDb } from "./setup-db";
import { User } from "@/models/User";
import { createOrganization } from "@/server/services/onboarding";
import {
  deleteAssembly, deleteTemplate, duplicateAssembly, duplicateTemplate,
  saveAssembly, saveQuoteAsTemplate, saveTemplate,
} from "@/server/services/library";
import { createQuote, saveQuote } from "@/server/services/quotes";
import { importCustomers } from "@/server/services/customers";
import { assembliesRepo, templatesRepo } from "@/server/repositories/library";
import { customersRepo } from "@/server/repositories/customers";
import type { QuoteSaveInput } from "@/lib/validators";

let A: { orgId: string; userId: string }, B: { orgId: string; userId: string };
let orgA: Awaited<ReturnType<typeof createOrganization>>;

const line = (description: string, qty: number, unitPrice: number) => ({
  description, qty, unit: "ea" as const, unitCost: Math.round(unitPrice / 2), unitPrice, markupBps: 10000, taxable: true, optional: false, selected: false, photoUrls: [],
});

beforeAll(async () => {
  await startDb();
  const [ua, ub] = await User.create([{ email: "lib-a@example.com" }, { email: "lib-b@example.com" }]);
  orgA = await createOrganization(String(ua._id), { businessName: "Alpha Electric", trades: ["electrical"], currency: "USD", taxRateBps: 825 });
  const orgB = await createOrganization(String(ub._id), { businessName: "Beta Roofing", trades: ["roofing"], currency: "USD", taxRateBps: 0 });
  A = { orgId: String(orgA._id), userId: String(ua._id) };
  B = { orgId: String(orgB._id), userId: String(ub._id) };
});
afterAll(stopDb);

describe("template library", () => {
  it("creates, updates and deletes a template inside its own org", async () => {
    const created = await saveTemplate(A, null, {
      name: "Service call", layout: "classic", intro: "Same-day service", terms: "Net 14", exclusions: "Permits", warranty: "90 days",
      sections: [{ title: "Scope", items: [line("Diagnostic", 1, 12900), { ...line("Extra hour", 1, 9500), optional: true }] }],
    });
    const id = String(created._id);
    expect(created.sections[0].items[1].selected).toBe(false);

    const updated = await saveTemplate(A, id, {
      name: "Service call v2", layout: "modern", intro: "Updated", terms: "Net 30", exclusions: "Permits and disposal", warranty: "1 year",
      sections: [{ title: "Scope", items: [line("Diagnostic", 2, 12900)] }],
    });
    expect(updated.name).toBe("Service call v2");
    expect(updated.exclusions).toBe("Permits and disposal");
    expect(updated.sections[0].items[0].qty).toBe(2);

    expect(await templatesRepo.get(B, id)).toBeNull();
    await saveTemplate(B, id, {
      name: "Hijack", layout: "classic", sections: [{ title: "X", items: [line("X", 1, 100)] }],
    }).then(() => { throw new Error("should not update across orgs"); }).catch((e) => expect((e as Error).message).toMatch(/not found/i));

    await expect(deleteTemplate(B, id)).rejects.toThrow(/not found/i);
    await deleteTemplate(A, id);
    expect(await templatesRepo.get(A, id)).toBeNull();
  });

  it("duplicates a template and saves a quote as one", async () => {
    const src = await templatesRepo.list(A);
    const original = src[0];
    const copy = await duplicateTemplate(A, String(original._id));
    expect(copy.name).toBe(`${original.name} (copy)`);

    const q = await createQuote(A, orgA.toObject());
    const input: QuoteSaveInput = {
      title: "Panel swap", sections: [{ title: "Scope", items: [line("200A panel", 1, 250000)] }],
      discount: { type: "percent", value: 0 }, deposit: { type: "percent", value: 2500 }, taxRateBps: 825, layout: "classic",
      intro: "Swap the panel", terms: "Net 14", exclusions: "Drywall repair", warranty: "1 year workmanship",
    };
    await saveQuote(A, String(q._id), input);
    const tp = await saveQuoteAsTemplate(A, String(q._id), "Panel swap template");
    expect(tp.name).toBe("Panel swap template");
    expect(tp.sections[0].items[0].description).toBe("200A panel");
    expect(tp.exclusions).toBe("Drywall repair");
    expect(tp.warranty).toBe("1 year workmanship");
    expect(tp.sections[0].items[0].photoUrls).toEqual([]);
  });

  it("copies a template's scope and legal text into a new quote", async () => {
    const tp = await templatesRepo.list(A);
    const fromTemplate = tp.find((x) => x.name === "Panel swap template")!;
    const q = await createQuote(A, orgA.toObject(), { templateId: String(fromTemplate._id) });
    expect(q.exclusions).toBe("Drywall repair");
    expect(q.warranty).toBe("1 year workmanship");
    expect(q.sections[0].items[0].description).toBe("200A panel");
  });
});

describe("assembly library", () => {
  it("builds a bundle with variables and reports a bad formula", async () => {
    const created = await saveAssembly(A, null, {
      name: "Drywall hang", variables: [{ key: "length", label: "Length", defaultValue: 12 }, { key: "height", label: "Height", defaultValue: 8 }],
      items: [{ description: "Drywall sheet", qty: 1, qtyFormula: "length*height/32", unit: "ea", unitCost: 1200, unitPrice: 2400, taxable: true }],
    });
    expect(created.items[0].qty).toBe(3); // 12*8/32
    expect(created.variables).toHaveLength(2);

    await expect(saveAssembly(A, null, {
      name: "Bad formula", variables: [], items: [{ description: "X", qty: 1, qtyFormula: "width*2", unit: "ea", unitCost: 0, unitPrice: 100, taxable: true }],
    })).rejects.toThrow(/can't be calculated/i);

    await expect(saveAssembly(B, String(created._id), {
      name: "Hijack", variables: [], items: [{ description: "X", qty: 1, unit: "ea", unitCost: 0, unitPrice: 100, taxable: true }],
    })).rejects.toThrow(/not found/i);
  });

  it("updates, duplicates and deletes assemblies within the org", async () => {
    const list = await assembliesRepo.list(A);
    const a = list.find((x) => x.name === "Drywall hang")!;
    const updated = await saveAssembly(A, String(a._id), {
      name: "Drywall hang v2", variables: [{ key: "length", label: "Length", defaultValue: 10 }],
      items: [{ description: "Drywall sheet", qty: 2, unit: "ea", unitCost: 1200, unitPrice: 2400, taxable: true }],
    });
    expect(updated.name).toBe("Drywall hang v2");
    expect(updated.items[0].qty).toBe(2);

    const copy = await duplicateAssembly(A, String(updated._id));
    expect(copy.name).toBe("Drywall hang v2 (copy)");
    expect(await assembliesRepo.get(B, String(copy._id))).toBeNull();

    await deleteAssembly(A, String(copy._id));
    expect(await assembliesRepo.get(A, String(copy._id))).toBeNull();
    await expect(deleteAssembly(B, String(updated._id))).rejects.toThrow(/not found/i);
  });
});

describe("customer CSV import", () => {
  it("imports valid rows, reports bad ones and keeps orgs apart", async () => {
    const result = await importCustomers(A, [
      { name: "Jane Hartley", email: "JANE@EXAMPLE.COM", phone: "555-0100", company: "Hartley Homes", address: "1 Main St", city: "Austin", state: "TX", zip: "78701" },
      { name: "", email: "nobody@example.com" },
      { name: "Bob Stone", email: "not-an-email" },
    ]);
    expect(result.imported).toBe(1);
    expect(result.skipped).toBe(2);
    expect(result.errors[0]).toMatch(/^Row 3:/);

    const list = await customersRepo.list(A, { q: "Hartley" });
    expect(list.total).toBe(1);
    expect(list.items[0].email).toBe("jane@example.com");
    expect(list.items[0].addresses?.[0]?.city).toBe("Austin");
    expect((await customersRepo.list(B, { q: "Hartley" })).total).toBe(0);
    await expect(importCustomers(A, new Array(2001).fill({ name: "X" }))).rejects.toThrow(/2,000/);
  });
});

