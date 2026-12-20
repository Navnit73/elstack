import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startDb, stopDb } from "./setup-db";
import { User } from "@/models/User";
import { createOrganization } from "@/server/services/onboarding";
import { createQuoteFromTakeoff, takeoffCatalogFor } from "@/server/services/electrical";
import { priceBookRepo } from "@/server/repositories/priceBook";
import { quotesRepo } from "@/server/repositories/quotes";
import { saveQuote, markSent, decide } from "@/server/services/quotes";
import { calculateTakeoff, starterTakeoffRows, type TakeoffInput, type TakeoffResult } from "@/lib/electrical/takeoff";
import { ELECTRICAL_CATALOG } from "@/lib/electrical/catalog";

const row = (over: Partial<TakeoffInput["rows"][number]> = {}): TakeoffInput["rows"][number] => ({
  id: "r1", label: "Receptacles", deviceType: "receptacle", quantity: 10, method: "nm", wireSize: 12, amps: 20, branchFeet: 40, homeRunFeet: 30, ...over,
});
const qty = (r: TakeoffResult, sku: string) => r.lines.find((l) => l.sku === sku)?.quantity;

describe("electrical takeoff", () => {
  it("adds devices, boxes, plates, cable, breaker, fittings and labor for a receptacle circuit", () => {
    const r = calculateTakeoff({ rows: [row()], wastePct: 10 });
    expect(qty(r, "EL-DEV-DUPLEX")).toBe(10);
    expect(qty(r, "EL-BOX-1G")).toBe(10);
    expect(qty(r, "EL-PLATE-1G")).toBe(10);
    expect(qty(r, "EL-DEV-WIRENUT")).toBe(30);
    expect(qty(r, "EL-WIRE-NM-12")).toBe(473); // (10 x 40 + 30) + 10% waste
    expect(qty(r, "EL-FIT-CABLE-STAPLE")).toBe(158); // one every 3 ft, rounded up
    expect(qty(r, "EL-BRK-20")).toBe(1);
    expect(qty(r, "EL-LABOR-ELEC")).toBe(16.1); // 10 points x 0.75 hr + 430 ft pulling at 50 ft/hr
    expect(r.totalDevices).toBe(10);
    expect(r.totalCircuits).toBe(1);
    expect(r.totalWireFeet).toBe(473);
    expect(r.totalConduitFeet).toBe(0);
  });

  it("switches to conduit, individual conductors, couplings, connectors and straps instantly", () => {
    const r = calculateTakeoff({ rows: [row({ method: "emt" })], wastePct: 10 });
    expect(qty(r, "EL-WIRE-NM-12")).toBeUndefined();
    expect(qty(r, "EL-FIT-CABLE-STAPLE")).toBeUndefined();
    expect(qty(r, "EL-WIRE-THHN-12")).toBe(1419); // three conductors in the raceway
    expect(qty(r, "EL-COND-EMT-05")).toBe(473);
    expect(qty(r, "EL-FIT-EMT-COUP-05")).toBe(48);
    expect(qty(r, "EL-FIT-EMT-CONN-05")).toBe(2);
    expect(qty(r, "EL-FIT-EMT-STRAP-05")).toBe(158);
    expect(qty(r, "EL-LABOR-ELEC")).toBe(19.11); // conduit/fishing labor is 35% higher
    expect(r.totalConduitFeet).toBe(473);
  });

  it("picks a larger raceway and conductor for a dedicated 50A circuit", () => {
    const r = calculateTakeoff({
      rows: [row({ deviceType: "dedicated", quantity: 1, method: "pvc", wireSize: 6, amps: 50, branchFeet: 0, homeRunFeet: 80 })], wastePct: 10,
    });
    expect(qty(r, "EL-DEV-DUPLEX")).toBeUndefined();
    expect(qty(r, "EL-BOX-1G")).toBeUndefined();
    expect(qty(r, "EL-WIRE-THHN-6")).toBe(264);
    expect(qty(r, "EL-COND-PVC-10")).toBe(88);
    expect(qty(r, "EL-FIT-PVC-COUP-10")).toBe(9);
    expect(qty(r, "EL-FIT-PVC-STRAP-10")).toBe(30);
    expect(qty(r, "EL-BRK-50")).toBe(1);
    expect(qty(r, "EL-LABOR-ELEC")).toBe(3.66);
  });

  it("aggregates repeated materials across circuits and respects an empty row", () => {
    const r = calculateTakeoff({
      rows: [row(), row({ id: "r2", method: "nm", wireSize: 12, quantity: 2, branchFeet: 10 }), row({ id: "r3", quantity: 0 })], wastePct: 0,
    });
    expect(qty(r, "EL-DEV-DUPLEX")).toBe(12);
    expect(qty(r, "EL-WIRE-NM-12")).toBe(480); // r1: 10*40+30 = 430; r2: 2*10+30 = 50
    expect(qty(r, "EL-BRK-20")).toBe(2);
    expect(r.totalCircuits).toBe(2);
    expect(r.rows.find((x) => x.id === "r3")?.wireFeet).toBe(0);
  });

  it("starts with a useful two-circuit takeoff", () => {
    let n = 0;
    const r = calculateTakeoff({ rows: starterTakeoffRows(() => `id${n++}`), wastePct: 10 });
    expect(r.totalCircuits).toBe(2);
    expect(r.totalDevices).toBe(20);
    expect(qty(r, "EL-DEV-DUPLEX")).toBe(12);
    expect(qty(r, "EL-DEV-LIGHT")).toBe(8);
    expect(qty(r, "EL-WIRE-NM-12")).toBeGreaterThan(0);
    expect(qty(r, "EL-WIRE-NM-14")).toBeGreaterThan(0);
  });
});

// ---------- integration with the price book and quote service ----------
let A: { orgId: string; userId: string }, B: { orgId: string; userId: string };
let orgA: Awaited<ReturnType<typeof createOrganization>>;

beforeAll(async () => {
  await startDb();
  const [ua, ub] = await User.create([{ email: "takeoff-a@example.com" }, { email: "takeoff-b@example.com" }]);
  orgA = await createOrganization(String(ua._id), { businessName: "Volt Electric", trades: ["electrical"], currency: "USD", taxRateBps: 825 });
  const orgB = await createOrganization(String(ub._id), { businessName: "Other Trade", trades: ["plumbing"], currency: "USD", taxRateBps: 0 });
  A = { orgId: String(orgA._id), userId: String(ua._id) };
  B = { orgId: String(orgB._id), userId: String(ub._id) };
});
afterAll(stopDb);

describe("electrical takeoff in the org", () => {
  it("seeds the full material catalog with SKUs and follows price-book edits", async () => {
    const items = await priceBookRepo.all(A);
    expect(items.filter((i) => i.sku).length).toBe(ELECTRICAL_CATALOG.length);
    const wire = items.find((i) => i.sku === "EL-WIRE-NM-12")!;
    await priceBookRepo.update(A, String(wire._id), {
      name: "Copper 12/2 NM-B cable", unit: wire.unit, unitCost: 150, unitPrice: 260, markupBps: 0, taxable: wire.taxable, category: wire.category ?? undefined, trade: wire.trade ?? undefined, sku: wire.sku ?? undefined, active: true,
    });
    const catalog = await takeoffCatalogFor(A);
    expect(catalog.find((c) => c.sku === "EL-WIRE-NM-12")?.unitPrice).toBe(260);
    expect(catalog.find((c) => c.sku === "EL-WIRE-NM-12")?.description).toBe("Copper 12/2 NM-B cable");
    expect(catalog.find((c) => c.sku === "EL-WIRE-NM-12")?.priceBookItemId).toBe(String(wire._id));
    // Another org's empty electrical catalog falls back to starter prices and cannot see A's edit.
    expect((await takeoffCatalogFor(B)).find((c) => c.sku === "EL-WIRE-NM-12")?.unitPrice).toBe(155);
  });

  it("creates an editable quote with the generated phases and the customer attached", async () => {
    const { Customer } = await import("@/models/Customer");
    const customer = await Customer.create({ organizationId: A.orgId, name: "Jane Hartley" });
    const quote = await createQuoteFromTakeoff(A, orgA.toObject(), {
      title: "Hartley kitchen rough-in", customerId: String(customer._id),
      rows: [row()], wastePct: 10,
    });
    const saved = (await quotesRepo.get(A, quote.id))!;
    expect(saved.title).toBe("Hartley kitchen rough-in");
    expect(String(saved.customerId)).toBe(String(customer._id));
    expect(saved.sections.map((s) => s.title)).toEqual(["Devices & boxes", "Wiring & raceway", "Breakers", "Labor"]);
    expect(saved.sections[0].items.map((i) => i.description)).toEqual(expect.arrayContaining(["Duplex receptacle, 15A", "Device box, 1-gang", "Device plate, 1-gang"]));
    expect(saved.sections[3].items[0].description).toBe("Licensed electrician");
    expect(saved.sections[1].items[0].description).toBe("Copper 12/2 NM-B cable");
    expect(saved.totals!.total).toBeGreaterThan(saved.totals!.cost!);
    expect(quote.catalog.find((c) => c.sku === "EL-WIRE-NM-12")?.unitPrice).toBe(260);
  });
});

describe("bid assumptions", () => {
  it("persists overhead, lost time and target margin, and changing only those does not clear a signature", async () => {
    const quote = await createQuoteFromTakeoff(A, orgA.toObject(), { title: "Bid settings check", rows: [row()], wastePct: 10 });
    const first = (await quotesRepo.get(A, quote.id))!;
    const input = (q: typeof first, sections: unknown, bidSettings: { overheadBps: number; lostTimeBps: number; targetMarginBps: number }) => ({
      title: q.title, customerId: q.customerId ? String(q.customerId) : undefined, jobAddress: q.jobAddress ? JSON.parse(JSON.stringify(q.jobAddress)) : undefined,
      sections, discount: { type: q.discount?.type ?? "percent", value: q.discount?.value ?? 0 },
      deposit: { type: q.deposit?.type ?? "percent", value: q.deposit?.value ?? 0 }, taxRateBps: q.taxRateBps ?? 0,
      intro: q.intro ?? undefined, terms: q.terms ?? undefined, exclusions: q.exclusions ?? undefined, warranty: q.warranty ?? undefined,
      layout: q.layout ?? "classic", bidSettings,
    });
    const saved = await saveQuote(A, quote.id, input(first, first.sections, { overheadBps: 2000, lostTimeBps: 750, targetMarginBps: 3000 }) as never);
    expect(saved?.bidSettings).toMatchObject({ overheadBps: 2000, lostTimeBps: 750, targetMarginBps: 3000 });

    await markSent(A, quote.id, {});
    await decide(first.publicToken, { decision: "accept", name: "Pat", selectedOptionalIds: [], signature: "data:image/png;base64,AAAA" }, {});
    const accepted = (await quotesRepo.get(A, quote.id))!;
    expect(accepted.status).toBe("accepted");
    const changed = await saveQuote(A, quote.id, input(accepted, JSON.parse(JSON.stringify(accepted.sections)), { overheadBps: 1000, lostTimeBps: 0, targetMarginBps: 2000 }) as never);
    expect(changed?.status).toBe("accepted");
    expect(changed?.signature?.name).toBe("Pat");
    expect(changed?.bidSettings?.overheadBps).toBe(1000);
  });
});

describe("takeoff quote safety", () => {
  it("rejects a stale customer without leaving an empty quote behind", async () => {
    const before = await quotesRepo.countSince(A, new Date(0));
    await expect(createQuoteFromTakeoff(A, orgA.toObject(), { title: "Bad customer", customerId: "not-a-customer", rows: [row()], wastePct: 10 })).rejects.toThrow(/Customer not found/);
    expect(await quotesRepo.countSince(A, new Date(0))).toBe(before);
  });
});

describe("dedicated circuit rows", () => {
  it("treats one row as one dedicated circuit and rejects a quantity above one", () => {
    expect(() => calculateTakeoff({ rows: [row({ deviceType: "dedicated", quantity: 2 })] })).toThrow(/one circuit/i);
    const one = calculateTakeoff({ rows: [row({ deviceType: "dedicated", quantity: 1, homeRunFeet: 80, branchFeet: 0, method: "nm", wireSize: 6, amps: 50 })] });
    expect(qty(one, "EL-BRK-50")).toBe(1);
    expect(one.totalCircuits).toBe(1);
  });
});
