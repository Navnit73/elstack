import { getTenant } from "@/server/tenant";
import { can } from "@/lib/limits";
import { quickbooksInvoiceRows } from "@/server/services/integrations";
import { csvResponse, toCsv } from "@/lib/csv";

export async function GET() {
  const t = await getTenant();
  if (t.role !== "owner" && t.role !== "admin") return new Response("Forbidden", { status: 403 });
  if (!can(t.org.subscription, "integrations")) return new Response("Integrations need the Team plan.", { status: 402 });
  const { header, rows } = await quickbooksInvoiceRows(t);
  return csvResponse(toCsv(header, rows), "quickbooks-invoices.csv");
}
