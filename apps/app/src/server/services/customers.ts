import { customerSchema } from "@/lib/validators";
import { customersRepo } from "@/server/repositories/customers";
import { UserError } from "@/server/action";
import type { TenantCtx } from "@/server/tenant";

const cell = (r: Record<string, string>, ...keys: string[]) => {
  for (const k of keys) {
    const v = r[k];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return undefined;
};

/**
 * Import customers from CSV rows (parsed in the browser). Every row goes through the same
 * customerSchema as the form, so one bad phone/email doesn't reject the whole file and the
 * returned errors name the row a person can fix.
 */
export async function importCustomers(ctx: TenantCtx, rows: Record<string, string>[]) {
  if (!Array.isArray(rows) || rows.length > 2000) throw new UserError("Import up to 2,000 rows at a time.");
  const good = [], errors: string[] = [];
  for (const [i, r] of rows.entries()) {
    const address = {
      line1: cell(r, "address", "address line 1", "street", "line1"),
      line2: cell(r, "address line 2", "line2"),
      city: cell(r, "city", "town"),
      region: cell(r, "state", "province", "region"),
      postalCode: cell(r, "zip", "zip code", "postal code", "postcode"),
      country: cell(r, "country"),
    };
    const parsed = customerSchema.safeParse({
      name: cell(r, "name", "customer", "customer name", "client"),
      email: cell(r, "email", "e-mail", "email address") ?? "",
      phone: cell(r, "phone", "telephone", "mobile", "phone number"),
      company: cell(r, "company", "business", "organization"),
      notes: cell(r, "notes", "note"),
      address: Object.values(address).some(Boolean) ? address : undefined,
    });
    if (parsed.success) good.push(parsed.data);
    else errors.push(`Row ${i + 2}: ${parsed.error.issues[0].path.join(".")} ${parsed.error.issues[0].message}`);
  }
  if (good.length) await customersRepo.insertMany(ctx, good);
  return { imported: good.length, skipped: errors.length, errors: errors.slice(0, 20) };
}
