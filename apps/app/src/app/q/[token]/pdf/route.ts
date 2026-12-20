import { quotesRepo } from "@/server/repositories/quotes";
import { Organization } from "@/models/Organization";
import { Customer } from "@/models/Customer";
import { connectDb } from "@/lib/db";
import { rateLimit, RateLimitError } from "@/lib/rate-limit";
import { renderQuotePdf } from "@/lib/pdf/build";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    await rateLimit(`pdf:${req.headers.get("x-forwarded-for") ?? "local"}`, 30, 60);
  } catch (e) {
    if (e instanceof RateLimitError) return new Response(e.message, { status: 429 });
    throw e;
  }
  await connectDb();
  const q = await quotesRepo.byToken((await params).token);
  if (!q || q.status === "draft") return new Response("Not found", { status: 404 });
  const [org, customer] = await Promise.all([Organization.findById(q.organizationId).lean(), q.customerId ? Customer.findOne({ _id: q.customerId, organizationId: q.organizationId }).lean() : null]);
  const pdf = await renderQuotePdf(q.toObject(), org, customer);
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${q.number}.pdf"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
}
