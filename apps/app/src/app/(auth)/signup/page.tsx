import type { Metadata } from "next";
import { isGoogleEnabled } from "@/auth";
import { safeNext } from "@/lib/auth/redirect";
import { AuthForm } from "../AuthForm";
import { googleAction, signupAction } from "../actions";

export const metadata: Metadata = { title: "Create account" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string; email?: string }> }) {
  const { callbackUrl, email } = await searchParams;
  const next = safeNext(callbackUrl);
  return <AuthForm mode="signup" action={signupAction} googleAction={isGoogleEnabled ? googleAction : undefined} next={next} defaultEmail={email?.slice(0, 200)} />;
}
