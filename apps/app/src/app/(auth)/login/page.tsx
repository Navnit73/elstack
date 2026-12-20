import type { Metadata } from "next";
import { isGoogleEnabled } from "@/auth";
import { AuthForm } from "../AuthForm";
import { googleAction, loginAction } from "../actions";

export const metadata: Metadata = { title: "Log in" };

const ERRORS: Record<string, string> = {
  link: "This email already has a password account. Log in with your email and password.",
  google: "Google sign-in failed. Try again or use email and password.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string; error?: string }> }) {
  const { callbackUrl, error } = await searchParams;
  // Only same-site redirects after login. Auth.js sends a full URL, so keep just its path (dropping any other host).
  // Collapsing leading slashes stops "//evil.com" from surviving as a path.
  const u = callbackUrl && URL.canParse(callbackUrl, "http://x") ? new URL(callbackUrl, "http://x") : null;
  const next = u ? `${u.pathname.replace(/^\/+/, "/")}${u.search}` : undefined;
  return (
    <>
      {error && <p role="alert" className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{ERRORS[error] ?? "Sign-in failed. Please try again."}</p>}
      <AuthForm mode="login" action={loginAction} googleAction={isGoogleEnabled ? googleAction : undefined} next={next} />
    </>
  );
}
