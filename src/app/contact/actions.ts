"use server";
import { headers } from "next/headers";
import { CONTACT_TOPICS } from "@/lib/trust";

export type ContactState = {
  status: "idle" | "sent" | "error";
  error?: string;
  fieldErrors?: Partial<Record<"name" | "email" | "message", string>>;
  values?: { name: string; email: string; topic: string; message: string };
};

// shortcut: in-memory limiter, correct for the single PM2 process; add Turnstile or Redis if spam gets past it.
const hits = new Map<string, number[]>();
const MAX_PER_HOUR = 5;
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= MAX_PER_HOUR) { hits.set(ip, recent); return true; }
  hits.set(ip, [...recent, now]);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < 3_600_000)) hits.delete(k);
  return false;
}

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

export async function sendContact(_prev: ContactState, form: FormData): Promise<ContactState> {
  // Hidden field only bots fill in: pretend it worked and send nothing.
  if (text(form.get("company"))) return { status: "sent" };

  const values = { name: text(form.get("name")), email: text(form.get("email")), topic: text(form.get("topic")), message: text(form.get("message")) };
  const fieldErrors: NonNullable<ContactState["fieldErrors"]> = {};
  if (!values.name) fieldErrors.name = "Please enter your name.";
  else if (values.name.length > 100) fieldErrors.name = "That name is too long.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email) || values.email.length > 254) fieldErrors.email = "Please enter a valid email address.";
  if (values.message.length < 10) fieldErrors.message = "Please write at least a sentence so we can help.";
  else if (values.message.length > 5000) fieldErrors.message = "Please keep it under 5,000 characters.";
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors, values };

  const h = await headers();
  const ip = h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (limited(ip)) return { status: "error", error: "You've sent a few messages already. Please try again later.", values };

  const key = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!key || !to) {
    console.error("contact form: RESEND_API_KEY or CONTACT_TO_EMAIL is not set");
    return { status: "error", error: "We couldn't send your message right now. Please try again in a few minutes.", values };
  }

  const topic = CONTACT_TOPICS.find(([v]) => v === values.topic)?.[1] ?? "Something else";
  const oneLine = (s: string) => s.replace(/\s+/g, " ");
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: `Quoteasily contact form <${process.env.EMAIL_FROM ?? "quotes@quoteasily.com"}>`,
        to: [to],
        reply_to: values.email, // hitting Reply answers the visitor
        subject: `[Quoteasily] ${topic}: ${oneLine(values.name)}`,
        text: `Name: ${oneLine(values.name)}\nEmail: ${values.email}\nTopic: ${topic}\nSent: ${new Date().toISOString()}\n\n${values.message}\n`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      console.error("contact form: Resend rejected the message", res.status, await res.text());
      return { status: "error", error: "We couldn't send your message right now. Please try again in a few minutes.", values };
    }
  } catch (e) {
    console.error("contact form: send failed", e);
    return { status: "error", error: "We couldn't send your message right now. Please try again in a few minutes.", values };
  }
  return { status: "sent" };
}
