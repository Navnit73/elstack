import { getTenant } from "@/server/tenant";
import { quotesRepo } from "@/server/repositories/quotes";
import { customersRepo } from "@/server/repositories/customers";
import { renderQuotePdf } from "@/lib/pdf/build";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const t = await getTenant();
  const q = await quotesRepo.get(t, (await params).id);
  if (!q) return new Response("Not found", { status: 404 });
  const customer = q.customerId ? await customersRepo.get(t, String(q.customerId)) : null;
  const layout = new URL(req.url).searchParams.get("layout");
  const pdf = await renderQuotePdf(q, t.org, customer, layout === "modern" || layout === "compact" || layout === "classic" ? layout : undefined);
  const download = new URL(req.url).searchParams.has("download");
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${q.number}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
