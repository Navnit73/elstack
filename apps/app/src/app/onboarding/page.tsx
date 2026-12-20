import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connectDb } from "@/lib/db";
import { Membership } from "@/models/Membership";
import { getUserId } from "@/server/tenant";
import { Logo } from "@/components/layout/Logo";
import { Wizard } from "./Wizard";

export const metadata: Metadata = { title: "Set up your electrical business" };

export default async function OnboardingPage() {
  const userId = await getUserId();
  await connectDb();
  if (await Membership.exists({ userId })) redirect("/dashboard");
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col px-4 py-8">
      <Logo />
      <Wizard />
    </main>
  );
}
