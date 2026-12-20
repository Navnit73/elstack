import { getTenant } from "@/server/tenant";
import { buildAging } from "@/server/services/receivables";
import { csvResponse, toCsv } from "@/lib/csv";
import { fromMinor } from "@/lib/money";

const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
const money = (n: number) => fromMinor(n, 2).toFixed(2);

export async function GET(req: Request) {
  const t = await getTenant();
  if (t.role !== "owner" && t.role !== "admin") return new Response("Forbidden", { status: 403 });
  const sp = new URL(req.url).searchParams;
  const aging = await buildAging(t, t.org, { q: sp.get("q") ?? undefined, sort: sp.get("sort") ?? "balance" });
  const header = ["Customer", "Invoice", "Title", "Status", "Issued", "Due", "Days past due", "Aging bucket", "Invoice total", "Paid", "Balance", "Finance charge"];
  const rows = aging.rows.map((r) => [
    r.customerName, r.number, r.title, r.status, iso(r.issuedAt), iso(r.dueDate), r.daysPastDue, r.bucket,
    money(r.total), money(r.amountPaid), money(r.balance), money(r.financeCharge),
  ]);
  return csvResponse(toCsv(header, rows), `receivables-${iso(new Date())}.csv`);
}
