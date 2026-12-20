"use server";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { safeNext } from "@/lib/auth/redirect";
import { ORG_COOKIE } from "@/server/tenant";
import { connectDb } from "@/lib/db";
import { rateLimit, RateLimitError } from "@/lib/rate-limit";
import { loginSchema, signupSchema } from "@/lib/validators";
import { User } from "@/models/User";

export type AuthState = { error?: string; fields?: Record<string, string> } | undefined;

// Behind Cloudflare the socket and X-Forwarded-For are Cloudflare's edge IPs, so prefer the header that carries the visitor's address.
const clientIp = async () => {
  const h = await headers();
  return h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
};

export async function loginAction(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    await rateLimit(`login:${await clientIp()}:${parsed.data.email}`, 8, 60);
    await rateLimit(`login-acct:${parsed.data.email.toLowerCase()}`, 20, 900); // caps distributed guessing on one account
    await signIn("credentials", { ...parsed.data, redirectTo: safeNext(form.get("next")) ?? "/dashboard" });
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message };
    if (e instanceof AuthError) return { error: "Email or password is incorrect." };
    throw e; // redirect on success
  }
}

export async function signupAction(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = signupSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])) };
  try {
    await rateLimit(`signup:${await clientIp()}`, 5, 60);
  } catch (e) {
    return { error: (e as Error).message };
  }
  await connectDb();
  if (await User.exists({ email: parsed.data.email })) return { error: "An account with this email already exists. Log in instead." };
  try {
    await User.create({ name: parsed.data.name, email: parsed.data.email, passwordHash: await bcrypt.hash(parsed.data.password, 11) });
  } catch (e) {
    // two sign-ups racing on one email: the unique index decides
    if ((e as { code?: number }).code === 11000) return { error: "An account with this email already exists. Log in instead." };
    throw e;
  }
  // an invited person goes back to their invite instead of setting up a new business
  await signIn("credentials", { email: parsed.data.email, password: parsed.data.password, redirectTo: safeNext(form.get("next")) ?? "/onboarding" });
}

/** Ends the session (deletes the cookie) and forgets the selected business. Shared by every sign-out button. */
export async function signOutAction() {
  (await cookies()).delete(ORG_COOKIE);
  await signOut({ redirectTo: "/login" });
}

export async function googleAction() {
  await signIn("google", { redirectTo: "/dashboard" });
}
