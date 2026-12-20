import { getTenant } from "@/server/tenant";
import { priceBookRepo } from "@/server/repositories/priceBook";
import { fromMinor } from "@/lib/money";
import { csvResponse, toCsv } from "@/lib/csv";

export async function GET() {
  const t = await getTenant();
  const items = await priceBookRepo.all(t);
  const header = ["name", "description", "unit", "unitCost", "unitPrice", "taxable", "category", "sku"];
  const rows = items.map((i) => [i.name, i.description, i.unit, fromMinor(i.unitCost).toFixed(2), fromMinor(i.unitPrice).toFixed(2), i.taxable ? "yes" : "no", i.category, i.sku]);
  return csvResponse(toCsv(header, rows), "price-book.csv");
}
