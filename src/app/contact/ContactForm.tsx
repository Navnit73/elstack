"use client";
import { useActionState } from "react";
import Link from "next/link";
import { CONTACT_TOPICS } from "@/lib/trust";
import { sendContact, type ContactState } from "./actions";

const field = "mt-1.5 w-full rounded-lg border border-line bg-white px-3 text-base outline-none transition-colors duration-150 focus:border-brand focus:ring-2 focus:ring-brand/20 aria-[invalid=true]:border-red-600";

export function ContactForm() {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContact, { status: "idle" });
  const v = state.values;
  const err = state.fieldErrors ?? {};

  if (state.status === "sent") {
    return (
      <div role="status" className="rounded-2xl border border-ok/30 bg-ok-soft p-7">
        <h2 className="text-xl font-medium">Thanks, your message is on its way</h2>
        <p className="mt-2 text-muted">We read every message and reply by email. In the meantime, the <Link href="/faq" className="font-medium text-ink underline decoration-amber decoration-2 underline-offset-4">FAQ</Link> may already have your answer.</p>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="space-y-5">
      {state.error && <p role="alert" className="rounded-lg border border-red-600/30 bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</p>}
      <div>
        <label htmlFor="name" className="text-sm font-medium">Your name</label>
        <input id="name" name="name" autoComplete="name" required maxLength={100} defaultValue={v?.name} aria-invalid={!!err.name} aria-describedby={err.name ? "name-err" : undefined} className={`${field} h-12`} />
        {err.name && <p id="name-err" className="mt-1.5 text-sm text-red-700">{err.name}</p>}
      </div>
      <div>
        <label htmlFor="email" className="text-sm font-medium">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={v?.email} aria-invalid={!!err.email} aria-describedby={err.email ? "email-err" : undefined} className={`${field} h-12`} />
        {err.email && <p id="email-err" className="mt-1.5 text-sm text-red-700">{err.email}</p>}
      </div>
      <div>
        <label htmlFor="topic" className="text-sm font-medium">What is it about?</label>
        <select id="topic" name="topic" defaultValue={v?.topic ?? "question"} className={`${field} h-12`}>
          {CONTACT_TOPICS.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="message" className="text-sm font-medium">Message</label>
        <textarea id="message" name="message" rows={7} required maxLength={5000} defaultValue={v?.message} aria-invalid={!!err.message} aria-describedby={err.message ? "message-err" : undefined} className={`${field} py-3`} />
        {err.message && <p id="message-err" className="mt-1.5 text-sm text-red-700">{err.message}</p>}
      </div>
      {/* Honeypot: invisible to people and screen readers, bots fill it in */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Company<input name="company" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <button type="submit" disabled={pending} className="btn-primary w-full disabled:opacity-60 sm:w-auto">{pending ? "Sending…" : "Send message"}</button>
      <p className="text-sm text-muted">We use your details only to reply to you. See our <Link href="/privacy-policy" className="font-medium text-ink underline decoration-amber decoration-2 underline-offset-4">privacy policy</Link>.</p>
    </form>
  );
}
