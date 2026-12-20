"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { getTenant, requireRole } from "@/server/tenant";
import { run, UserError } from "@/server/action";
import { createQuote, duplicateQuote, markSent, priceLabel, saveQuote } from "@/server/services/quotes";
import { restoreVersion, saveQuoteAsTemplate } from "@/server/services/library";
import { quotesRepo } from "@/server/repositories/quotes";
import { customersRepo } from "@/server/repositories/customers";
import { quoteSaveSchema } from "@/lib/validators";
import { can, PlanLimitError } from "@/lib/limits";
import { sendEmail } from "@/lib/email";
import { quoteEmail } from "@/lib/email/templates";
import { rateLimit } from "@/lib/rate-limit";
import { money } from "@/lib/format";

export async function newQuoteAction(opts: { templateId?: string; customerId?: string }) {
  const res = await run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const q = await createQuote(t, t.org, opts);
    return String(q._id);
  });
  if (!res.ok) return res;
  redirect(`/quotes/${res.data}`);
}

/** Autosave target. Server recomputes totals; the client never sends them. */
export async function saveQuoteAction(id: string, input: unknown, baseRev: unknown) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const data = quoteSaveSchema.parse(input);
    // a quote that already had options keeps them after a downgrade, so its autosave never breaks
    if ((data.options?.length ?? 0) >= 2 && !can(t.org.subscription, "options") && !(await quotesRepo.get(t, id))?.options?.length) {
      throw new PlanLimitError("good / better / best options");
    }
    const q = await saveQuote(t, id, data, z.number().int().min(0).parse(baseRev));
    return { status: q.status, totals: q.totals, editRev: q.editRev, savedAt: new Date().toISOString() };
  });
}

export async function duplicateQuoteAction(id: string) {
  const res = await run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const q = await duplicateQuote(t, t.org, id);
    return String(q!._id);
  });
  if (!res.ok) return res;
  redirect(`/quotes/${res.data}`);
}

export async function deleteQuoteAction(id: string) {
  const res = await run(async () => {
    const t = await getTenant();
    requireRole(t, "admin");
    await quotesRepo.remove(t, id);
  });
  if (!res.ok) return res;
  redirect("/quotes");
}

/** Keep the current scope as a reusable starting point (Templates page). */
export async function saveQuoteAsTemplateAction(id: string, name?: string) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const tp = await saveQuoteAsTemplate(t, id, name);
    revalidatePath("/templates");
    revalidatePath("/quotes/new");
    return { id: String(tp._id), name: tp.name };
  });
}

/** Restore a snapshot from the version history. The service applies the signature and lock rules. */
export async function restoreVersionAction(id: string, version: unknown) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const q = await restoreVersion(t, id, z.number().int().min(1).parse(version));
    revalidatePath(`/quotes/${id}`);
    revalidatePath(`/quotes/${id}/versions`);
    revalidatePath(`/quotes/${id}/activity`);
    revalidatePath("/quotes");
    return { editRev: q.editRev };
  });
}

const sendSchema = z.object({ to: z.email("Enter the customer's email"), message: z.string().max(2000).optional() });

export async function sendQuoteAction(id: string, input: unknown) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const { to, message } = sendSchema.parse(input);
    await rateLimit(`send:${t.orgId}`, 30, 3600);
    const q = await quotesRepo.get(t, id);
    if (!q) throw new UserError("Quote not found");
    if (!q.sections.some((s) => s.items.length)) throw new UserError("Add at least one line item before sending.");
    assertNotPastValid(q.validUntil);
    const customer = q.customerId ? await customersRepo.get(t, String(q.customerId)) : null;
    const url = `${await appUrl()}/q/${q.publicToken}`;
    const mail = quoteEmail({
      businessName: t.org.name, brandColor: t.org.brandColor ?? "#2563eb", customerName: customer?.name, quoteNumber: q.number, title: q.title,
      total: priceLabel(q as never, money(t.org)), validUntil: q.validUntil?.toLocaleDateString(t.org.locale ?? "en-US", { dateStyle: "medium" }), message, url,
    });
    const sent = await sendEmail({ to, ...mail, replyTo: t.org.email ?? undefined, fromName: t.org.name });
    await markSent(t, id, { channel: "email", to });
    revalidatePath(`/quotes/${id}`);
    return { dev: !!sent.dev };
  });
}

/** Share links (SMS/WhatsApp/copy) also count as sending. */
export async function markSharedAction(id: string, channel: "sms" | "whatsapp" | "link") {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const q = await quotesRepo.get(t, id);
    if (!q) throw new UserError("Quote not found");
    if (["draft", "expired", "declined"].includes(q.status)) {
      assertNotPastValid(q.validUntil);
      await markSent(t, id, { channel });
    }
    revalidatePath(`/quotes/${id}`);
  });
}

/** A quote sent past its valid-until date opens as "expired" and can't be accepted. */
function assertNotPastValid(validUntil?: Date | null) {
  if (validUntil && validUntil < new Date()) throw new UserError("The valid-until date has passed. Pick a new date before sending.");
}

async function appUrl() {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}
