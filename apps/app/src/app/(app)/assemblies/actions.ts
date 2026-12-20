"use server";
import { revalidatePath } from "next/cache";
import { getTenant, requireRole } from "@/server/tenant";
import { run } from "@/server/action";
import { assemblySchema } from "@/lib/validators";
import { deleteAssembly, duplicateAssembly, saveAssembly } from "@/server/services/library";

export async function saveAssemblyAction(id: string | null, input: unknown) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const data = assemblySchema.parse(input);
    const a = await saveAssembly(t, id, data);
    revalidatePath("/assemblies");
    revalidatePath("/api/price-book");
    return { id: String(a._id) };
  });
}

export async function deleteAssemblyAction(id: string) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "admin");
    await deleteAssembly(t, id);
    revalidatePath("/assemblies");
    revalidatePath("/api/price-book");
  });
}

export async function duplicateAssemblyAction(id: string) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const a = await duplicateAssembly(t, id);
    revalidatePath("/assemblies");
    revalidatePath("/api/price-book");
    return { id: String(a._id) };
  });
}
