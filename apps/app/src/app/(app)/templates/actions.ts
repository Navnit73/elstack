"use server";
import { revalidatePath } from "next/cache";
import { getTenant, requireRole } from "@/server/tenant";
import { run } from "@/server/action";
import { templateSchema } from "@/lib/validators";
import { deleteTemplate, duplicateTemplate, saveTemplate } from "@/server/services/library";

export async function saveTemplateAction(id: string | null, input: unknown) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const data = templateSchema.parse(input);
    const tp = await saveTemplate(t, id, data);
    revalidatePath("/templates");
    revalidatePath("/quotes/new");
    return { id: String(tp._id) };
  });
}

export async function deleteTemplateAction(id: string) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "admin");
    await deleteTemplate(t, id);
    revalidatePath("/templates");
    revalidatePath("/quotes/new");
  });
}

export async function duplicateTemplateAction(id: string) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const tp = await duplicateTemplate(t, id);
    revalidatePath("/templates");
    revalidatePath("/quotes/new");
    return { id: String(tp._id) };
  });
}

