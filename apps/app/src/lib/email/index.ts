import "server-only";
import { devFallbacks } from "@/lib/env";
import { Resend } from "resend";
import fs from "node:fs/promises";
import path from "node:path";

export type Email = { to: string; subject: string; html: string; text: string; replyTo?: string; fromName?: string; attachments?: { filename: string; content: Buffer }[] };

const FROM = process.env.EMAIL_FROM ?? "quotes@quoteasily.com";

/** Sends through Resend when configured; in dev, writes the email to .dev-mail/ and logs the path. */
export async function sendEmail(e: Email): Promise<{ id: string; dev?: boolean }> {
  const key = process.env.RESEND_API_KEY;
  const from = `${(e.fromName ?? "Quoteasily").replace(/["<>]/g, "")} <${FROM}>`;
  if (key) {
    const { data, error } = await new Resend(key).emails.send({ from, to: e.to, subject: e.subject, html: e.html, text: e.text, replyTo: e.replyTo, attachments: e.attachments });
    if (error) throw new Error(`Email failed: ${error.message}`);
    return { id: data!.id };
  }
  if (!devFallbacks()) throw new Error("RESEND_API_KEY is not set");
  const dir = path.join(process.cwd(), ".dev-mail");
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, `${Date.now()}-${e.to.replace(/[^a-z0-9@.]/gi, "_")}.html`);
  await fs.writeFile(file, `<!-- to: ${e.to} | subject: ${e.subject} -->\n${e.html}`);
  for (const a of e.attachments ?? []) await fs.writeFile(file.replace(/\.html$/, `-${a.filename.replace(/[^\w.-]/g, "_")}`), a.content);
  console.info(`[dev email] to=${e.to} subject="${e.subject}" -> ${file}`);
  return { id: file, dev: true };
}
