"use server";
import { revalidatePath } from "next/cache";
import { getTenant, requireRole } from "@/server/tenant";
import { run } from "@/server/action";
import { brandingSchema } from "@/lib/validators";
import { Organization } from "@/models/Organization";
import { setUnset } from "@/server/repositories/base";

export async function saveBusinessAction(input: unknown) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "admin");
    const data = brandingSchema.parse(input);
    await Organization.updateOne({ _id: t.orgId }, setUnset(data), { runValidators: true });
    revalidatePath("/", "layout");
  });
}
