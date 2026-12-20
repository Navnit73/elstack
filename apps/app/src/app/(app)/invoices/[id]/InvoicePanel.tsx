"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Mail, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatMoney, toMinor } from "@/lib/money";
import { PAYMENT_METHODS, type InvoiceStatus } from "@/lib/constants";
import { deletePaymentAction, recordPaymentAction, sendInvoiceAction, voidInvoiceAction } from "../actions";

type Props = {
  id: string; status: InvoiceStatus; canEdit: boolean; canAdmin: boolean; currency: string; locale: string; total: number; amountPaid: number; balance: number;
  sentAt?: string; customerEmail: string; payments: { id: string; amount: number; method: string; date: string; note: string }[];
};

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** Balance, payments (recorded by hand: the app never takes money), sending and voiding. */
export function InvoicePanel({ id, status, canEdit, canAdmin, currency, locale, total, amountPaid, balance, sentAt, customerEmail, payments }: Props) {
  const m = (n: number) => formatMoney(n, currency, locale);
  const open = status !== "void";
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<keyof typeof PAYMENT_METHODS>("check");
  const [paidAt, setPaidAt] = useState(today);
  const [note, setNote] = useState("");
  const [to, setTo] = useState(customerEmail);
  const [message, setMessage] = useState("");
  const [busy, start] = useTransition();
  const [act, setAct] = useState<"pay" | "send" | "void" | string>("");

  const go = (key: string, fn: () => Promise<{ ok: boolean; error?: string }>, ok: string, after?: () => void) => {
    setAct(key);
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.error);
      toast.success(ok);
      after?.();
    });
  };
  const pay = () => {
    const cents = toMinor(amount);
    if (!cents || cents <= 0) return void toast.error("Enter the amount you received");
    go("pay", () => recordPaymentAction(id, { amount: cents, method, paidAt, note: note || undefined }), "Payment recorded", () => { setAmount(""); setNote(""); });
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border bg-card p-4">
        <p className="text-sm text-muted-foreground">{status === "paid" ? "Paid in full" : "Balance due"}</p>
        <p className="tabular mt-1 text-3xl font-medium">{m(status === "paid" ? total : balance)}</p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Paid so far" aria-valuemin={0} aria-valuemax={total} aria-valuenow={amountPaid}>
          <div className="h-full rounded-full bg-success transition-[width] duration-300" style={{ width: `${total ? Math.min(100, (amountPaid / total) * 100) : 0}%` }} />
        </div>
        <p className="tabular mt-2 text-xs text-muted-foreground">{m(amountPaid)} of {m(total)} received{sentAt ? ` · emailed ${sentAt}` : ""}</p>
      </section>

      {canEdit && open && balance > 0 && (
        <section className="rounded-xl border bg-card p-4">
          <h2 className="font-medium">Record a payment</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Money your customer paid you directly.</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label htmlFor="amt">Amount</Label><Input id="amt" inputMode="decimal" className="tabular" placeholder={(balance / 100).toFixed(2)} value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="method">Method</Label>
              <select id="method" value={method} onChange={(e) => setMethod(e.target.value as keyof typeof PAYMENT_METHODS)} className="h-11 w-full rounded-lg border bg-card px-3">
                {Object.entries(PAYMENT_METHODS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </div>
            <div className="space-y-1.5"><Label htmlFor="paid">Date</Label><Input id="paid" type="date" value={paidAt} max={today()} onChange={(e) => setPaidAt(e.target.value)} /></div>
            <div className="space-y-1.5"><Label htmlFor="note">Note</Label><Input id="note" placeholder="e.g. check #1042" value={note} onChange={(e) => setNote(e.target.value)} /></div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={pay} pending={busy && act === "pay"} disabled={busy}>Record payment</Button>
            <Button variant="ghost" onClick={() => setAmount((balance / 100).toFixed(2))} disabled={busy}>Fill balance</Button>
          </div>
        </section>
      )}

      {payments.length > 0 && (
        <section className="rounded-xl border bg-card">
          <h2 className="border-b px-4 py-3 font-medium">Payments</h2>
          <ul className="divide-y">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <div className="min-w-0 flex-1"><p className="tabular font-medium">{m(p.amount)}</p><p className="truncate text-muted-foreground">{p.date} · {p.method}{p.note ? ` · ${p.note}` : ""}</p></div>
                {canAdmin && open && (
                  <Button variant="ghost" size="icon" aria-label={`Remove payment of ${m(p.amount)}`} pending={busy && act === p.id} disabled={busy}
                    onClick={() => confirm(`Remove the ${m(p.amount)} payment?`) && go(p.id, () => deletePaymentAction(id, p.id), "Payment removed")}><Trash2 /></Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {canEdit && open && (
        <section className="rounded-xl border bg-card p-4">
          <h2 className="font-medium">Email invoice</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Sends the PDF to your customer. Replies come to your email.</p>
          <div className="mt-3 space-y-3">
            <div className="space-y-1.5"><Label htmlFor="to">Customer email</Label><Input id="to" type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="customer@example.com" /></div>
            <div className="space-y-1.5"><Label htmlFor="msg">Message (optional)</Label><Textarea id="msg" rows={2} value={message} onChange={(e) => setMessage(e.target.value)} /></div>
            <Button variant="accent" className="w-full" pending={busy && act === "send"} disabled={busy || !to} onClick={() => go("send", () => sendInvoiceAction(id, { to, message: message || undefined }), "Invoice sent")}><Mail /> {sentAt ? "Send again" : "Send invoice"}</Button>
          </div>
        </section>
      )}

      {canAdmin && open && amountPaid === 0 && (
        <Button variant="ghost" className="self-start text-muted-foreground" pending={busy && act === "void"} disabled={busy}
          onClick={() => confirm("Void this invoice? The quote goes back to accepted so you can invoice it again.") && go("void", () => voidInvoiceAction(id), "Invoice voided")}>Void invoice</Button>
      )}
    </div>
  );
}
