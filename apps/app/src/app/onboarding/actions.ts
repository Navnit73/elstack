"use server";
import { redirect } from "next/navigation";
import { connectDb } from "@/lib/db";
import { onboardingSchema } from "@/lib/validators";
import { Membership } from "@/models/Membership";
import { createOrganization } from "@/server/services/onboarding";
import { getUserId } from "@/server/tenant";
import { run } from "@/server/action";

export async function completeOnboarding(input: unknown) {
  const res = await run(async () => {
    const userId = await getUserId();
    const data = onboardingSchema.parse(input);
    await connectDb();
    if (await Membership.exists({ userId })) return; // already onboarded (double submit)
    await createOrganization(userId, data);
  });
  if (!res.ok) return res;
  redirect("/quotes/new?tutorial=1");
}
