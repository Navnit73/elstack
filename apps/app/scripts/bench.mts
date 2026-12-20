// Performance benchmark: seeds a throwaway database at realistic volume, then times the hot queries
// and reports each one's query plan (index use, documents examined, in-memory sorts).
//
//   pnpm bench:db                          # terminal 1: in-memory MongoDB on :27027 (nothing is persisted)
//   pnpm bench seed                        # terminal 2: fill it (one large business + 300 small ones)
//   pnpm bench run                         # time the queries; compare before/after a change
//
// It refuses any database that isn't on localhost, so it can never touch Atlas.
import mongoose, { Types } from "mongoose";
import { nanoid } from "nanoid";
import { Quote } from "../src/models/Quote";
import { Customer } from "../src/models/Customer";
import { Invoice, Payment } from "../src/models/Invoice";
import { ActivityLog, Counter } from "../src/models/ActivityLog";
import { Organization } from "../src/models/Organization";
import { Membership } from "../src/models/Membership";
import { User } from "../src/models/User";
import { PriceBookItem } from "../src/models/PriceBookItem";
import { quotesRepo } from "../src/server/repositories/quotes";
import { customersRepo } from "../src/server/repositories/customers";
import { invoicesRepo } from "../src/server/repositories/invoices";
import { activityRepo } from "../src/server/repositories/activity";
import { priceBookRepo } from "../src/server/repositories/priceBook";
import { buildReport } from "../src/server/services/reports";

const URI = process.env.BENCH_MONGODB_URI ?? "mongodb://127.0.0.1:27027/quote-bench";
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(URI)) throw new Error(`bench only runs against localhost, got ${URI}`);
await mongoose.connect(URI);

const BIG = { quotes: 20_000, customers: 3_000, invoices: 4_000, payments: 6_000, activity: 60_000, items: 800 };
const SMALL_ORGS = 300, SMALL_QUOTES = 40;
const DAY = 86_400_000, now = Date.now();
const pick = <T,>(a: readonly T[], i: number) => a[i % a.length];
const STATUSES = ["draft", "sent", "viewed", "accepted", "declined", "expired", "invoiced", "paid"] as const;

const line = (i: number) => ({ _id: new Types.ObjectId(), description: `Line item ${i}`, qty: 1 + (i % 5), unit: "ea", unitCost: 5000, markupBps: 2000, unitPrice: 6000, taxable: true });
const sections = (n: number) => [0, 1].map((s) => ({ _id: new Types.ObjectId(), title: `Section ${s}`, items: [0, 1, 2, 3].map((k) => line(n + k)) }));
const totals = (n: number) => ({ subtotal: 48000 + n, tax: 3960, discount: 0, total: 51960 + n, deposit: 12990 });

function quoteDoc(orgId: Types.ObjectId, userId: Types.ObjectId, customerIds: Types.ObjectId[], i: number) {
  const status = pick(STATUSES, i);
  const created = new Date(now - (i % 400) * DAY);
  const sent = status === "draft" ? undefined : new Date(created.getTime() + 3600_000);
  const s = sections(i);
  return {
    organizationId: orgId, number: `Q-${i}`, title: pick(["Kitchen remodel", "Panel upgrade", "Re-roof", "Water heater", "Repaint"], i) + ` ${i}`,
    customerId: pick(customerIds, i), createdBy: userId, status, sections: s, totals: totals(i), publicToken: nanoid(24), editRev: 1, version: 1,
    taxRateBps: 825, discount: { type: "percent", value: 0 }, deposit: { type: "percent", value: 2500 },
    options: i % 10 === 0 ? [{ name: "Good", sections: s, totals: totals(i) }, { name: "Better", sections: sections(i + 1), totals: totals(i + 9) }] : [],
    versions: sent ? [1, 2].slice(0, 1 + (i % 2)).map((v) => ({ version: v, at: sent, sections: s, totals: totals(i) })) : [],
    sentAt: sent, validUntil: new Date(created.getTime() + 30 * DAY),
    acceptedAt: ["accepted", "invoiced", "paid"].includes(status) ? new Date(created.getTime() + 2 * DAY) : undefined,
    declinedAt: status === "declined" ? new Date(created.getTime() + 2 * DAY) : undefined,
    createdAt: created, updatedAt: new Date(created.getTime() + (i % 7) * DAY),
  };
}

async function insert(model: mongoose.Model<never>, docs: object[]) {
  for (let i = 0; i < docs.length; i += 2000) await model.collection.insertMany(docs.slice(i, i + 2000), { ordered: false });
}

async function seed() {
  await mongoose.connection.dropDatabase();
  for (const m of Object.values(mongoose.models)) await m.syncIndexes();
  const user = await User.create({ name: "Bench Owner", email: "bench@example.com" });
  const big = await Organization.create({ name: "Bench Big Co", slug: "bench-big", currency: "USD", subscription: { plan: "team", status: "active" } });
  await Membership.create({ userId: user._id, organizationId: big._id, role: "owner" });

  const custIds = Array.from({ length: BIG.customers }, () => new Types.ObjectId());
  await insert(Customer as never, custIds.map((_id, i) => ({ _id, organizationId: big._id, name: `Customer ${String(i).padStart(5, "0")}`, email: `c${i}@example.com`, createdAt: new Date(), updatedAt: new Date() })));
  await insert(PriceBookItem as never, Array.from({ length: BIG.items }, (_, i) => ({ organizationId: big._id, name: `Item ${i}`, category: pick(["Labor", "Materials", "Fees"], i), unit: "ea", unitCost: 1000, unitPrice: 2000, active: true })));
  const quotes = Array.from({ length: BIG.quotes }, (_, i) => quoteDoc(big._id, user._id, custIds, i));
  await insert(Quote as never, quotes);
  const invQuotes = quotes.filter((q) => ["invoiced", "paid"].includes(q.status)).slice(0, BIG.invoices);
  const invoices = invQuotes.map((q, i) => ({
    _id: new Types.ObjectId(), organizationId: big._id, quoteId: (q as { _id?: Types.ObjectId })._id, number: `INV-${i}`, title: q.title, customerId: q.customerId,
    status: pick(["sent", "partially_paid", "paid", "draft"], i), totals: q.totals, amountPaid: i % 3 ? 20000 : 0, dueDate: new Date(now + ((i % 60) - 30) * DAY),
    publicToken: nanoid(24), createdAt: new Date(now - (i % 300) * DAY), updatedAt: new Date(now - (i % 300) * DAY),
  }));
  await insert(Invoice as never, invoices);
  await insert(Payment as never, Array.from({ length: BIG.payments }, (_, i) => ({ organizationId: big._id, invoiceId: pick(invoices, i)._id, amount: 10000, method: "card", paidAt: new Date(now - (i % 365) * DAY), createdAt: new Date() })));
  await insert(ActivityLog as never, Array.from({ length: BIG.activity }, (_, i) => ({
    organizationId: big._id, entity: "quote", entityId: new Types.ObjectId(), action: pick(["created", "sent", "viewed", "accepted"], i),
    actor: pick(["user", "customer", "system"], i), createdAt: new Date(now - i * 600_000),
  })));
  await Counter.create({ organizationId: big._id, key: "quote", seq: BIG.quotes });

  // many small businesses, so every query has to stay inside its own org
  for (let o = 0; o < SMALL_ORGS; o++) {
    const org = await Organization.create({ name: `Small ${o}`, slug: `small-${o}`, currency: "USD" });
    const cs = [new Types.ObjectId()];
    await insert(Customer as never, [{ _id: cs[0], organizationId: org._id, name: "Only customer", createdAt: new Date(), updatedAt: new Date() }]);
    await insert(Quote as never, Array.from({ length: SMALL_QUOTES }, (_, i) => quoteDoc(org._id, user._id, cs, i)));
  }
  console.log(`seeded: ${await Quote.estimatedDocumentCount()} quotes, ${await Customer.estimatedDocumentCount()} customers, ${await Invoice.estimatedDocumentCount()} invoices, ${await ActivityLog.estimatedDocumentCount()} activity`);
}

// winning plan in one line: IXSCAN{index} > FETCH > SORT(in memory!) ...
function planOf(e: { queryPlanner?: { winningPlan?: unknown }; executionStats?: { totalDocsExamined: number; totalKeysExamined: number; nReturned: number } }) {
  const stages: string[] = [];
  const walk = (p: Record<string, unknown> | undefined) => {
    if (!p) return;
    const name = (p.stage as string) ?? (p.queryPlan as Record<string, unknown> | undefined)?.stage;
    if (name) stages.push(name === "IXSCAN" ? `IXSCAN{${Object.keys(p.keyPattern as object).join(",")}}` : name);
    walk((p.inputStage ?? p.queryPlan) as Record<string, unknown> | undefined);
    for (const s of (p.inputStages as Record<string, unknown>[] | undefined) ?? []) walk(s);
  };
  walk(e.queryPlanner?.winningPlan as Record<string, unknown>);
  const x = e.executionStats;
  return `${stages.reverse().join(" > ")}  docs=${x?.totalDocsExamined} keys=${x?.totalKeysExamined} returned=${x?.nReturned}`;
}

async function time(label: string, fn: () => Promise<unknown>, explain?: () => Promise<unknown>, runs = 30) {
  for (let i = 0; i < 3; i++) await fn();
  const ms: number[] = [];
  for (let i = 0; i < runs; i++) { const t = performance.now(); await fn(); ms.push(performance.now() - t); }
  ms.sort((a, b) => a - b);
  const plan = explain ? planOf((await explain()) as never) : "";
  console.log(`${label.padEnd(34)} p50 ${ms[runs >> 1].toFixed(1).padStart(7)} ms   p95 ${ms[Math.floor(runs * 0.95)].toFixed(1).padStart(7)} ms   ${plan}`);
}

async function run() {
  const org = await Organization.findOne({ slug: "bench-big" }).lean();
  if (!org) throw new Error("run `pnpm bench seed` first");
  const ctx = { orgId: String(org._id) };
  const o = org._id;
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const someQuote = await Quote.findOne({ organizationId: o, status: "sent" }).select("_id").lean();
  const ex = <T,>(q: mongoose.Query<T, unknown>) => () => q.explain("executionStats");

  await time("quotes list, page 1", () => quotesRepo.list(ctx), ex(Quote.find({ organizationId: o }).sort({ updatedAt: -1 }).limit(25)));
  await time("quotes list, status=sent", () => quotesRepo.list(ctx, { status: "sent" }), ex(Quote.find({ organizationId: o, status: "sent" }).sort({ updatedAt: -1 }).limit(25)));
  await time("quotes list, page 300", () => quotesRepo.list(ctx, { page: 300 }));
  const custId = (await Quote.findById(someQuote!._id).select("customerId").lean())!.customerId!;
  await time("quotes list, by customer", () => quotesRepo.list(ctx, { customerId: String(custId) }),
    ex(Quote.find({ organizationId: o, customerId: custId }).sort({ updatedAt: -1 }).limit(25)));
  await time("quotes search 'kitchen'", () => quotesRepo.list(ctx, { q: "kitchen" }));
  await time("monthly quote count (free cap)", () => quotesRepo.countSince(ctx, monthStart), ex(Quote.find({ organizationId: o, createdAt: { $gte: monthStart } })));
  await time("dashboard status stats", () => quotesRepo.statusStats(ctx));
  await time("quote get (builder load)", () => quotesRepo.get(ctx, String(someQuote!._id)));
  await time("customers list, page 1", () => customersRepo.list(ctx), ex(Customer.find({ organizationId: o }).sort({ name: 1 }).limit(25)));
  await time("customers search", () => customersRepo.list(ctx, { q: "Customer 012" }));
  await time("invoices list, page 1", () => invoicesRepo.list(ctx), ex(Invoice.find({ organizationId: o }).sort({ updatedAt: -1 }).limit(25)));
  await time("notifications feed", () => activityRepo.feed(ctx), ex(ActivityLog.find({ organizationId: o, actor: { $in: ["customer", "system"] } }).sort({ createdAt: -1, _id: -1 }).limit(10)));
  await time("notifications unread count", () => activityRepo.countFeedSince(ctx, new Date(now - 7 * DAY)));
  await time("price book, all items", () => priceBookRepo.all(ctx));
  await time("reports, last 30 days", () => buildReport(ctx, { from: new Date(now - 30 * DAY), to: new Date(now) }), undefined, 10);
  await time("tenant lookup (every request)", async () => { await Membership.find({ userId: org._id }).lean(); await Organization.findById(o).lean(); });
  await time("job: follow-up candidates (all orgs)", () => Quote.find({ status: { $in: ["sent", "viewed"] }, sentAt: { $lte: new Date(now - 3 * DAY) }, customerId: { $exists: true } }).lean(), undefined, 5);
}

const mode = process.argv[2];
if (mode === "seed") await seed();
else if (mode === "run") await run();
else console.log("usage: tsx scripts/bench.mts seed|run");
await mongoose.disconnect();
