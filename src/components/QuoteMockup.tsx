import { JOBS, type JobKey } from "@/lib/site";

const money = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });

const TIMELINE = [
  ["Sent", "2:02 pm"],
  ["Viewed", "2:09 pm"],
  ["Signed", "2:14 pm"],
  ["Signed PDF sent", "2:14 pm"],
] as const;

// The hero "moment": a real-looking quote, viewed and signed, rendered in code
export function QuoteMockup({ job }: { job: JobKey }) {
  const { client, title, items } = JOBS[job];
  const subtotal = items.reduce((s, [, q, , p]) => s + q * p, 0);
  const tax = subtotal * 0.0825;
  const total = subtotal + tax;

  return (
    <div aria-hidden className="relative select-none">
      <div className="rounded-2xl border border-line bg-white text-ink shadow-[0_24px_48px_rgba(0,0,0,0.35)]">
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-5 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink text-xs font-semibold text-white">HE</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">Hartley Electric</p>
              <p className="font-mono text-xs text-muted">Q-1042<span className="hidden sm:inline"> · valid 30 days</span></p>
            </div>
          </div>
          <span className="mt-1 shrink-0 rotate-[-6deg] rounded-md border-2 border-[#b7791f] bg-amber-soft px-2 py-0.5 text-xs font-semibold sm:px-3 sm:py-1 sm:text-sm text-[#8a5a00]">
            Approved
          </span>
        </div>

        <div className="px-5 pt-5 sm:px-8">
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt className="text-xs text-muted">Prepared for</dt><dd className="mt-1 font-medium">{client}</dd></div>
            <div><dt className="text-xs text-muted">Job</dt><dd className="mt-1 font-medium">{title}</dd></div>
          </dl>

          <table className="mt-6 w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th className="pb-2 font-normal">Item</th>
                <th className="hidden pb-2 text-right font-normal sm:table-cell">Qty</th>
                <th className="pb-2 text-right font-normal">Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map(([name, q, unit, p]) => (
                <tr key={name} className="border-b border-line">
                  <td className="py-3 pr-2">{name}</td>
                  <td className="hidden py-3 text-right font-mono text-xs text-muted sm:table-cell">{q.toLocaleString()} {unit}</td>
                  <td className="py-3 text-right font-mono tabular-nums">{money(q * p)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex flex-wrap items-end justify-between gap-6 py-5">
            <div className="relative">
              <svg viewBox="0 0 172 48" className="h-11 w-40 text-ink" fill="none">
                <path
                  d="M4 34C14 10 26 6 26 28s10 18 20-4 18-18 22 2 14 18 26-6c8-14 14 8 22 6s14-12 26-8 16 4 22 0"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                />
              </svg>
              <div className="mt-1 w-44 border-t border-ink/20 pt-1.5 text-xs text-muted">Signed by {client}</div>
            </div>
            <dl className="space-y-1 text-right text-sm">
              <div className="flex justify-end gap-6 text-muted"><dt>Tax 8.25%</dt><dd className="font-mono tabular-nums">{money(tax)}</dd></div>
              <div className="flex items-baseline justify-end gap-6"><dt className="text-muted">Total</dt><dd className="font-mono text-xl font-medium tabular-nums sm:text-2xl">{money(total)}</dd></div>
            </dl>
          </div>
        </div>

        <ol className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-b-2xl border-t border-line bg-paper px-5 py-4 sm:grid-cols-4 sm:px-8">
          {TIMELINE.map(([label, time], i) => {
            const last = i === TIMELINE.length - 1;
            return (
              <li key={label} className="flex items-start gap-2">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${last ? "bg-ok" : "bg-ink/25"}`} />
                <span>
                  <span className={`block text-xs font-medium ${last ? "text-ok" : ""}`}>{label}</span>
                  <span className="font-mono text-xs text-muted">{time}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
