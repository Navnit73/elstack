// Demo data: one electrical contractor with customers, quotes in each status and a partly paid invoice.
// Usage: pnpm seed   (login: demo@quoteasily.com / demo-password)
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User } from "../src/models/User";
import { Membership } from "../src/models/Membership";
import { Organization } from "../src/models/Organization";
import { Customer } from "../src/models/Customer";
import { Quote } from "../src/models/Quote";
import { createOrganization } from "../src/server/services/onboarding";
import { createQuote, saveQuote, markSent } from "../src/server/services/quotes";
import { createInvoiceFromQuote, markInvoiceSent, recordPayment } from "../src/server/services/invoices";
import { templatesRepo } from "../src/server/repositories/library";

const EMAIL = "demo@quoteasily.com";
await mongoose.connect(process.env.MONGODB_URI!);

const existing = await User.findOne({ email: EMAIL });
if (existing) {
  const m = await Membership.findOne({ userId: existing._id });
  if (m) {
    for (const model of Object.values(mongoose.models)) if (model.schema.path("organizationId")) await model.deleteMany({ organizationId: m.organizationId });
    await Organization.deleteOne({ _id: m.organizationId });
  }
  await User.deleteOne({ _id: existing._id });
}

const user = await User.create({ name: "Demo Owner", email: EMAIL, passwordHash: await bcrypt.hash("demo-password", 11) });
const org = await createOrganization(String(user._id), { businessName: "Ridgeline Electric", trades: ["electrical"], currency: "USD", taxRateBps: 825 });
await Organization.updateOne({ _id: org._id }, { $set: { phone: "(503) 555-0199", email: "office@ridgeline.example", licenseNumber: "CCB 241873", financeChargeEnabled: true, financeChargeBps: 150, financeChargeGraceDays: 10, subscription: { plan: "pro", status: "active" } } });
const ctx = { orgId: String(org._id), userId: String(user._id) };
const orgDoc = (await Organization.findById(org._id).lean())!;

const customers = await Customer.insertMany([
  { name: "Jane Hartley", email: "jane@example.com", phone: "(503) 555-0142", addresses: [{ line1: "18 Alder St", city: "Portland", region: "OR", postalCode: "97205" }] },
  { name: "Marcus Ortega", email: "marcus@example.com", phone: "(503) 555-0177" },
  { name: "Priya Patel", email: "priya@example.com", company: "Patel Dental", phone: "(503) 555-0111" },
].map((c) => ({ ...c, organizationId: org._id })));

const templates = await templatesRepo.list(ctx);
const template = templates.find((t) => t.name === "Service upgrade") ?? templates[0];
const plan: [string, "draft" | "sent" | "viewed" | "accepted" | "declined"][] = [
  ["200A service upgrade", "accepted"], ["EV charger install", "viewed"], ["Kitchen circuit additions", "sent"],
  ["Whole-house rewire", "draft"], ["Panel and lighting upgrade", "declined"], ["Troubleshooting and repair", "sent"],
];
let invoiceId: string | undefined;
for (const [i, [name, status]] of plan.entries()) {
  const customer = customers[i % customers.length];
  const q = await createQuote(ctx, orgDoc, { templateId: String(template._id), customerId: String(customer._id) });
  const doc = (await Quote.findById(q._id).lean())!;
  await saveQuote(ctx, String(q._id), {
    title: name, customerId: String(customer._id), layout: "classic", taxRateBps: 825,
    discount: { type: "percent", value: 0 }, deposit: { type: "percent", value: doc.deposit?.value ?? 0 },
    sections: JSON.parse(JSON.stringify(doc.sections)).map((s: { items: { qty: number }[] }) => ({ ...s, items: s.items.map((it, n) => ({ ...it, qty: [1, 8, 2.5, 40][n % 4] })) })),
  });
  if (status !== "draft") await markSent(ctx, String(q._id), { channel: "seed" });
  if (status === "viewed") await Quote.updateOne({ _id: q._id }, { status, viewedAt: new Date() });
  if (status === "accepted") {
    await Quote.updateOne({ _id: q._id }, { status, viewedAt: new Date(), acceptedAt: new Date(), signature: { name: customers[0].name, ip: "203.0.113.7", ua: "seed", at: new Date() } });
    const inv = await createInvoiceFromQuote(ctx, String(q._id));
    invoiceId = String(inv._id);
    await markInvoiceSent(ctx, invoiceId);
    await recordPayment(ctx, invoiceId, { amount: 50000, method: "check", note: "Deposit" });
  }
  if (status === "declined") await Quote.updateOne({ _id: q._id }, { status, declinedAt: new Date(), declineReason: "Went with a cheaper bid" });
}

console.log(`Seeded "${orgDoc.name}" with an electrical catalog, ${customers.length} customers, ${plan.length} quotes${invoiceId ? " and a partly paid invoice" : ""}.\nLog in at /login with ${EMAIL} / demo-password`);
await mongoose.disconnect();
