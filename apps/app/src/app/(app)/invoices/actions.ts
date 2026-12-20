"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getTenant, requireRole } from "@/server/tenant";
import { run, UserError } from "@/server/action";
import { createInvoiceFromQuote, deletePayment, markInvoiceSent, recordPayment, voidInvoice, balanceOf } from "@/server/services/invoices";
import { invoicesRepo } from "@/server/repositories/invoices";
import { customersRepo } from "@/server/repositories/customers";
import { quotesRepo } from "@/server/repositories/quotes";
import { paymentSchema } from "@/lib/validators";
import { sendEmail } from "@/lib/email";
import { invoiceEmail } from "@/lib/email/templates";
import { renderInvoicePdf } from "@/lib/pdf/build";
import { rateLimit } from "@/lib/rate-limit";
import { money } from "@/lib/format";
import { requireFeature } from "@/lib/limits";

const done = (id: string) => { revalidatePath(`/invoices/${id}`); revalidatePath("/invoices"); };

/** From the quote builder: opens the quote's invoice, creating it the first time. */
export async function createInvoiceAction(quoteId: string) {
  const res = await run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    // opening an existing invoice stays allowed after a downgrade; only creating one needs the plan
    if (!(await invoicesRepo.forQuote(t, quoteId))) requireFeature(t.org.subscription, "invoices", "invoices");
    return String((await createInvoiceFromQuote(t, quoteId))._id);
  });
  if (!res.ok) return res;
  redirect(`/invoices/${res.data}`);
}

export async function recordPaymentAction(invoiceId: string, input: unknown) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const p = paymentSchema.parse(input);
    // A payment dated today is stamped now (noon could still be in the future); past days at noon, clear of timezone edges.
    const now = new Date();
    const paidAt = p.paidAt === now.toLocaleDateString("en-CA", { timeZone: t.org.timezone ?? undefined }) ? now : new Date(`${p.paidAt}T12:00:00Z`);
    if (paidAt > now) throw new UserError("The payment date can't be in the future.");
    await recordPayment(t, invoiceId, { amount: p.amount, method: p.method, paidAt, note: p.note });
    done(invoiceId);
  });
}

export async function deletePaymentAction(invoiceId: string, paymentId: string) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "admin");
    await deletePayment(t, paymentId);
    done(invoiceId);
  });
}

export async function voidInvoiceAction(invoiceId: string) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "admin");
    await voidInvoice(t, invoiceId);
    done(invoiceId);
  });
}

const sendSchema = z.object({ to: z.email("Enter the customer's email"), message: z.string().max(2000).optional() });

/** Emails the invoice PDF to the customer and marks it sent. */
export async function sendInvoiceAction(invoiceId: string, input: unknown) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    await rateLimit(`send-invoice:${t.userId}`, 20, 3600);
    const { to, message } = sendSchema.parse(input);
    const inv = await invoicesRepo.get(t, invoiceId);
    if (!inv) throw new UserError("Invoice not found");
    if (inv.status === "void") throw new UserError("This invoice is void.");
    const [customer, payments, quote] = await Promise.all([
      inv.customerId ? customersRepo.get(t, String(inv.customerId)) : null,
      invoicesRepo.payments(t, invoiceId),
      inv.quoteId ? quotesRepo.get(t, String(inv.quoteId)) : null,
    ]);
    const pdf = await renderInvoicePdf(inv, t.org, customer, payments, quote?.number);
    await sendEmail({
      to, replyTo: t.org.email ?? undefined, fromName: t.org.name, attachments: [{ filename: `${inv.number}.pdf`, content: pdf }],
      ...invoiceEmail({
        businessName: t.org.name, brandColor: t.org.brandColor ?? "#2450f0", customerName: customer?.name, invoiceNumber: inv.number, title: inv.title ?? "your job",
        balance: money(t.org)(balanceOf(inv)), due: inv.dueDate?.toLocaleDateString(t.org.locale ?? "en-US", { dateStyle: "medium" }), message: message || undefined,
      }),
    });
    await markInvoiceSent(t, invoiceId);
    done(invoiceId);
  });
}
