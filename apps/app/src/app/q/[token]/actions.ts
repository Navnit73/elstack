"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { run } from "@/server/action";
import { addCustomerComment, decide } from "@/server/services/quotes";
import { commentSchema, publicDecisionSchema } from "@/lib/validators";
import { rateLimit } from "@/lib/rate-limit";
import { Organization } from "@/models/Organization";
import { Membership } from "@/models/Membership";
import { User } from "@/models/User";
import { Customer } from "@/models/Customer";
import { sendEmail } from "@/lib/email";
import { decisionEmail, signedCopyEmail } from "@/lib/email/templates";
import { renderQuotePdf } from "@/lib/pdf/build";
import { money } from "@/lib/format";
import { connectDb } from "@/lib/db";

async function client() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local", ua: h.get("user-agent")?.slice(0, 300) ?? undefined };
}

export async function decideAction(input: unknown) {
  return run(async () => {
    const c = await client();
    await rateLimit(`decide:${c.ip}`, 10, 60);
    const d = publicDecisionSchema.parse(input);
    await connectDb();
    const q = await decide(d.token, d, c);
    revalidatePath(`/q/${d.token}`);
    // Tell the contractor (org email, else the owner's login email) and, on acceptance, send both sides the signed PDF.
    // Failures here must not undo the decision.
    try {
      const org = await Organization.findById(q.organizationId).lean();
      const owner = await Membership.findOne({ organizationId: q.organizationId, role: "owner" }).lean();
      const to = org?.email ?? (owner ? (await User.findById(owner.userId).lean())?.email : undefined);
      const customer = q.customerId ? await Customer.findOne({ _id: q.customerId, organizationId: q.organizationId }).lean() : null;
      if (org) {
        const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
        const total = money(org)(q.totals?.total ?? 0);
        const accepted = d.decision === "accept";
        const attachments = accepted ? [{ filename: `${q.number}-signed.pdf`, content: await renderQuotePdf(q.toObject(), org, customer) }] : undefined;
        if (to) await sendEmail({ to, attachments, ...decisionEmail({ brandColor: org.brandColor ?? "#2450f0", quoteNumber: q.number, customerName: d.name ?? customer?.name ?? "Your customer", decision: accepted ? "accepted" : "declined", total, url: `${appUrl}/quotes/${q._id}`, reason: d.reason }) });
        if (accepted && customer?.email) {
          await sendEmail({ to: customer.email, replyTo: org.email ?? undefined, fromName: org.name, attachments,
            ...signedCopyEmail({ businessName: org.name, brandColor: org.brandColor ?? "#2450f0", customerName: d.name ?? customer.name, quoteNumber: q.number, title: q.title, total, url: `${appUrl}/q/${q.publicToken}` }) });
        }
      }
    } catch (e) {
      console.error("decision notification failed", e);
    }
    return { status: q.status };
  });
}

export async function commentAction(input: unknown) {
  return run(async () => {
    const c = await client();
    await rateLimit(`comment:${c.ip}`, 5, 60);
    const d = commentSchema.parse(input);
    await connectDb();
    await addCustomerComment(d.token, d.body, c);
    revalidatePath(`/q/${d.token}`);
  });
}
