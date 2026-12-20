import { getTenant } from "@/server/tenant";
import { invoicesRepo } from "@/server/repositories/invoices";
import { customersRepo } from "@/server/repositories/customers";
import { quotesRepo } from "@/server/repositories/quotes";
import { renderInvoicePdf } from "@/lib/pdf/build";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const t = await getTenant();
  const id = (await params).id;
  const inv = await invoicesRepo.get(t, id);
  if (!inv) return new Response("Not found", { status: 404 });
  const [customer, payments, quote] = await Promise.all([
    inv.customerId ? customersRepo.get(t, String(inv.customerId)) : null,
    invoicesRepo.payments(t, id),
    inv.quoteId ? quotesRepo.get(t, String(inv.quoteId)) : null,
  ]);
  const pdf = await renderInvoicePdf(inv, t.org, customer, payments, quote?.number);
  const download = new URL(req.url).searchParams.has("download");
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${inv.number}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
