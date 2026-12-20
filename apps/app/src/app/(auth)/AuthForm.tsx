"use client";
import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AuthState } from "./actions";

/** Google's "G" in its brand colors (lucide has no brand icons). */
function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3.01c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.11A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.29 14.28A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.28V6.61h-4A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l4-3.11Z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l4 3.11C6.23 6.88 8.88 4.77 12 4.77Z" />
    </svg>
  );
}

type Props = { mode: "login" | "signup"; action: (s: AuthState, f: FormData) => Promise<AuthState>; googleAction?: () => Promise<void>; next?: string; defaultEmail?: string };

export function AuthForm({ mode, action, googleAction, next, defaultEmail }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const signup = mode === "signup";
  return (
    <>
      <h1 className="text-2xl font-medium">{signup ? "Create your account" : "Log in to Quoteasily"}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{signup ? "Free plan, no credit card. Built for electrical quotes, takeoffs and bids." : "Welcome back. Your electrical quotes, customers and price book are where you left them."}</p>
      {googleAction && (
        <form action={googleAction} className="mt-6">
          <Button type="submit" variant="outline" className="w-full"><GoogleIcon /> Continue with Google</Button>
        </form>
      )}
      <form action={formAction} className="mt-6 space-y-4" noValidate>
        {next && <input type="hidden" name="next" value={next} />}
        {signup && (
          <div className="space-y-1.5">
            <Label htmlFor="name">Your name</Label>
            <Input id="name" name="name" autoComplete="name" required aria-invalid={!!state?.fields?.name} />
            {state?.fields?.name && <p className="text-sm text-destructive">{state.fields.name}</p>}
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" defaultValue={defaultEmail} autoComplete="email" inputMode="email" required aria-invalid={!!state?.fields?.email} />
          {state?.fields?.email && <p className="text-sm text-destructive">{state.fields.email}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} required minLength={signup ? 8 : 1} aria-invalid={!!state?.fields?.password} />
          {state?.fields?.password && <p className="text-sm text-destructive">{state.fields.password}</p>}
        </div>
        {state?.error && !state.fields && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>}
        <Button type="submit" className="w-full" pending={pending}>{signup ? "Create account" : "Log in"}</Button>
      </form>
      {signup && (
        <p className="mt-4 text-center text-xs text-muted-foreground">
          By creating an account you agree to the <a href="https://quoteasily.com/terms" className="underline underline-offset-2" target="_blank" rel="noopener">Terms</a> and <a href="https://quoteasily.com/privacy-policy" className="underline underline-offset-2" target="_blank" rel="noopener">Privacy Policy</a>.
        </p>
      )}
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {signup ? <>Have an account? <Link href="/login" className="font-medium text-primary">Log in</Link></> : <>New here? <Link href="/signup" className="font-medium text-primary">Create an account</Link></>}
      </p>
    </>
  );
}
