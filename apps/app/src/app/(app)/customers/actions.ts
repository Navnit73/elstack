"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTenant, requireRole } from "@/server/tenant";
import { run, UserError } from "@/server/action";
import { customersRepo } from "@/server/repositories/customers";
import { importCustomers } from "@/server/services/customers";
import { customerSchema } from "@/lib/validators";
import { Quote } from "@/models/Quote";
import { scoped } from "@/server/repositories/base";

export async function saveCustomerAction(id: string | null, input: unknown) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const data = customerSchema.parse(input);
    const c = id ? await customersRepo.update(t, id, data) : await customersRepo.create(t, data);
    if (!c) throw new UserError("Customer not found");
    revalidatePath("/customers");
    return { id: String(c._id), name: c.name, email: c.email ?? null };
  });
}

/** CSV rows are parsed in the browser; each is validated here and bad rows are reported. */
export async function importCustomersAction(rows: Record<string, string>[]) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const result = await importCustomers(t, rows);
    revalidatePath("/customers");
    return result;
  });
}

export async function deleteCustomerAction(id: string) {
  const res = await run(async () => {
    const t = await getTenant();
    requireRole(t, "admin");
    if (await Quote.exists(scoped(t, { customerId: id }))) throw new UserError("This customer has quotes. Delete or reassign them first.");
    await customersRepo.remove(t, id);
  });
  if (!res.ok) return res;
  redirect("/customers");
}
