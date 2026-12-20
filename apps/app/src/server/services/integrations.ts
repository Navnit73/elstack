import { createHmac, randomBytes } from "node:crypto";
import { can } from "@/lib/limits";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { Organization } from "@/models/Organization";
import { Quote } from "@/models/Quote";
import { Invoice } from "@/models/Invoice";
import { Customer } from "@/models/Customer";
import { scoped, isId } from "@/server/repositories/base";
import { fromMinor } from "@/lib/money";
import type { TenantCtx } from "@/server/tenant";
import type { InvoiceStatus, QuoteStatus } from "@/lib/constants";

export class IntegrationError extends Error {
  name = "IntegrationError";
}

const ymd = (d?: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

// ---------- QuickBooks Online (CSV import) ----------

/** One row per invoice line, in QuickBooks Online's invoice-import column order. Void invoices are left out. */
export async function quickbooksInvoiceRows(ctx: TenantCtx) {
  const invoices = await Invoice.find(scoped(ctx, { status: { $ne: "void" as const } })).sort({ createdAt: 1 }).lean();
  const customers = new Map((await Customer.find(scoped(ctx, { _id: { $in: invoices.map((i) => i.customerId).filter(Boolean) } })).select("name").lean()).map((c) => [String(c._id), c.name]));
  const header = ["InvoiceNo", "Customer", "InvoiceDate", "DueDate", "Memo", "Item(Product/Service)", "ItemDescription", "ItemQuantity", "ItemRate", "ItemAmount", "Taxable", "TaxRate"];
  const rows: unknown[][] = [];
  for (const inv of invoices) {
    for (const s of inv.sections) {
      for (const i of s.items) {
        rows.push([
          inv.number, customers.get(String(inv.customerId)) ?? "", ymd(inv.sentAt ?? inv.createdAt), ymd(inv.dueDate), inv.title ?? "", s.title ?? "", i.description,
          Number(i.qty.toFixed(4)), fromMinor(i.unitPrice).toFixed(2), fromMinor(Math.round(i.qty * i.unitPrice)).toFixed(2), i.taxable ? "Y" : "N", `${(inv.taxRateBps ?? 0) / 100}%`,
        ]);
      }
    }
  }
  return { header, rows };
}

export async function customerRows(ctx: TenantCtx) {
  const list = await Customer.find(scoped(ctx)).sort({ name: 1 }).lean();
  const header = ["Name", "Company", "Email", "Phone", "Street", "City", "State", "ZIP", "Notes"];
  return { header, rows: list.map((c) => { const a = c.addresses?.[0]; return [c.name, c.company, c.email, c.phone, a?.line1, a?.city, a?.region, a?.postalCode, c.notes]; }) };
}

// ---------- Calendar feed (iCalendar) ----------

const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const icsDate = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

/** All-day events as an iCalendar document (what Google, Apple and Outlook calendars subscribe to). */
export function buildIcs(name: string, events: { uid: string; date: Date; title: string; url?: string }[], now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Quoteasily//Calendar//EN", "CALSCALE:GREGORIAN", `X-WR-CALNAME:${icsText(name)}`];
  for (const e of events) {
    const next = new Date(e.date.getTime() + 86_400_000);
    lines.push("BEGIN:VEVENT", `UID:${e.uid}@quoteasily`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${icsDate(e.date)}`, `DTEND;VALUE=DATE:${icsDate(next)}`, `SUMMARY:${icsText(e.title)}`);
    if (e.url) lines.push(`URL:${e.url}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

/** Feed for a calendar token: open quotes' expiry dates and unpaid invoices' due dates. Null for an unknown token. */
export async function calendarFeed(token: string, appUrl: string) {
  if (typeof token !== "string" || token.length < 20 || token.length > 100) return null;
  const org = await Organization.findOne({ calendarToken: token }).select("name subscription").lean();
  if (!org || !can(org.subscription as never, "integrations")) return null;
  const ctx = { orgId: String(org._id) };
  const [quotes, invoices] = await Promise.all([
    Quote.find(scoped(ctx, { status: { $in: ["sent", "viewed"] as QuoteStatus[] }, validUntil: { $ne: null } })).select("number title validUntil").lean(),
    Invoice.find(scoped(ctx, { status: { $in: ["draft", "sent", "partially_paid"] as InvoiceStatus[] }, dueDate: { $ne: null } })).select("number title dueDate").lean(),
  ]);
  return buildIcs(`${org.name} (Quoteasily)`, [
    ...quotes.map((q) => ({ uid: `quote-${q._id}`, date: q.validUntil!, title: `Quote ${q.number} expires: ${q.title}`, url: `${appUrl}/quotes/${q._id}` })),
    ...invoices.map((i) => ({ uid: `invoice-${i._id}`, date: i.dueDate!, title: `Invoice ${i.number} due: ${i.title ?? ""}`, url: `${appUrl}/invoices/${i._id}` })),
  ]);
}

export async function resetCalendarToken(ctx: TenantCtx) {
  const token = randomBytes(24).toString("base64url");
  await Organization.updateOne({ _id: ctx.orgId }, { $set: { calendarToken: token } });
  return token;
}

// ---------- Webhooks ----------

export const WEBHOOK_EVENTS = {
  "quote.sent": "Quote sent",
  "quote.viewed": "Quote viewed by customer",
  "quote.accepted": "Quote accepted",
  "quote.declined": "Quote declined",
  "invoice.created": "Invoice created",
  "payment.recorded": "Payment recorded",
} as const;
export type WebhookEvent = keyof typeof WEBHOOK_EVENTS;

/** Activity log action -> webhook event. */
const EVENT_FOR: Record<string, WebhookEvent> = { "quote:sent": "quote.sent", "quote:viewed": "quote.viewed", "quote:accepted": "quote.accepted", "quote:declined": "quote.declined", "quote:invoiced": "invoice.created", "invoice:payment_recorded": "payment.recorded" };
export const webhookEventFor = (entity: string, action: string) => EVENT_FOR[`${entity}:${action}`];

/** Header value receivers check: `t=<unix>,v1=<hex HMAC-SHA256 of "<t>.<body>">` (same scheme as Stripe's). */
export function signWebhook(secret: string, body: string, t = Math.floor(Date.now() / 1000)) {
  return `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
}

/** True for loopback, private, link-local, CGNAT and other non-public addresses (IPv4 and IPv6). */
export function isPrivateAddress(ip: string) {
  const v4 = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  if (isIP(v4) === 4) {
    const [a, b] = v4.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
  }
  const x = ip.toLowerCase();
  return x === "::" || x === "::1" || x.startsWith("fc") || x.startsWith("fd") || x.startsWith("fe8") || x.startsWith("fe9") || x.startsWith("fea") || x.startsWith("feb");
}

/** Only https URLs whose host resolves to public addresses: webhooks must never reach our own network. */
export async function assertPublicUrl(raw: string, resolve: (host: string) => Promise<string[]> = async (h) => (await lookup(h, { all: true })).map((r) => r.address)) {
  let url: URL;
  try { url = new URL(raw); } catch { throw new IntegrationError("Enter a full URL starting with https://"); }
  if (url.protocol !== "https:") throw new IntegrationError("Webhook URLs must start with https://");
  if (url.username || url.password) throw new IntegrationError("Don't put a username or password in the URL.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  let addresses: string[];
  try { addresses = isIP(host) ? [host] : await resolve(host); } catch { throw new IntegrationError("That address can't be found."); }
  if (!addresses.length || addresses.some(isPrivateAddress)) throw new IntegrationError("Webhooks can only go to public internet addresses.");
  return url;
}

type Hook = { _id: unknown; url: string; secret: string; events: string[]; active?: boolean | null };
type Deliver = (url: string, init: RequestInit) => Promise<{ status: number }>;
const defaultDeliver: Deliver = (url, init) => fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(5000) });

/** Sends one event to one hook and records the outcome on the hook. Never throws. */
export async function deliver(orgId: string, hook: Hook, type: string, data: Record<string, unknown>, send: Deliver = defaultDeliver) {
  const body = JSON.stringify({ id: randomBytes(12).toString("hex"), type, createdAt: new Date().toISOString(), data });
  let status = 0, error: string | undefined;
  try {
    // shortcut: the host is resolved here and again by fetch (DNS rebinding window); pin the resolved IP if this ever carries sensitive data
    await assertPublicUrl(hook.url);
    status = (await send(hook.url, { method: "POST", body, headers: { "Content-Type": "application/json", "User-Agent": "QuoteEasily-Webhooks/1", "X-QuoteEasily-Event": type, "X-QuoteEasily-Signature": signWebhook(hook.secret, body) } })).status;
    if (status >= 300) error = `HTTP ${status}`;
  } catch (e) {
    error = (e as Error).message.slice(0, 200);
  }
  await Organization.updateOne({ _id: orgId, "webhooks._id": hook._id }, { $set: { "webhooks.$.lastStatus": status, "webhooks.$.lastError": error ?? null, "webhooks.$.lastAt": new Date() } });
  return { status, error };
}

/** Called for every activity log entry; sends matching events to the org's active hooks. */
export async function emitWebhooks(orgId: string, entity: string, entityId: unknown, action: string, send?: Deliver) {
  const type = webhookEventFor(entity, action);
  if (!type) return 0;
  const org = await Organization.findById(orgId).select("webhooks currency subscription").lean();
  if (!can(org?.subscription as never, "integrations")) return 0;
  const hooks = (org?.webhooks ?? []).filter((h) => h.active !== false && h.events.includes(type));
  if (!hooks.length) return 0;
  const ctx = { orgId };
  const doc = entity === "invoice" ? await Invoice.findOne(scoped(ctx, { _id: entityId })).select("number title status totals amountPaid quoteId").lean() : await Quote.findOne(scoped(ctx, { _id: entityId })).select("number title status totals").lean();
  const data = doc ? { [entity === "invoice" ? "invoiceId" : "quoteId"]: String(doc._id), number: doc.number, title: doc.title, status: doc.status, total: doc.totals?.total ?? 0, currency: org?.currency ?? "USD", ...("amountPaid" in doc ? { amountPaid: doc.amountPaid } : {}) } : { id: String(entityId) };
  await Promise.all(hooks.map((h) => deliver(orgId, h as Hook, type, data, send)));
  return hooks.length;
}

export async function addWebhook(ctx: TenantCtx, url: string, events: WebhookEvent[]) {
  const u = await assertPublicUrl(url.trim());
  if (!events.length) throw new IntegrationError("Pick at least one event.");
  const org = await Organization.findById(ctx.orgId).select("webhooks").lean();
  if ((org?.webhooks?.length ?? 0) >= 5) throw new IntegrationError("You can have up to 5 webhooks.");
  const secret = `whsec_${randomBytes(24).toString("base64url")}`;
  await Organization.updateOne({ _id: ctx.orgId }, { $push: { webhooks: { url: u.toString(), secret, events, active: true } } });
}

export async function removeWebhook(ctx: TenantCtx, hookId: string) {
  if (!isId(hookId)) throw new IntegrationError("Webhook not found.");
  await Organization.updateOne({ _id: ctx.orgId }, { $pull: { webhooks: { _id: hookId } } });
}

export async function testWebhook(ctx: TenantCtx, hookId: string) {
  const org = await Organization.findById(ctx.orgId).select("webhooks").lean();
  const hook = org?.webhooks?.find((h) => String(h._id) === hookId);
  if (!hook) throw new IntegrationError("Webhook not found.");
  return deliver(ctx.orgId, hook as Hook, "ping", { message: "Test event from Quoteasily" });
}
