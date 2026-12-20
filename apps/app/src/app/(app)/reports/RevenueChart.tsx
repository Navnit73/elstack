import { formatMoney } from "@/lib/money";

/** Column chart: one series, the current month in the accent, the rest neutral. Hover or focus a column for its value. */
export function RevenueChart({ data, currency, locale }: { data: { month: string; value: number }[]; currency: string; locale: string }) {
  const m = (n: number) => formatMoney(n, currency, locale);
  const compact = (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 }).format(n / 100);
  const label = (k: string, style: "short" | "long" = "short") => new Date(`${k}-15T12:00:00Z`).toLocaleDateString(locale, { month: style, year: style === "long" ? "numeric" : undefined, timeZone: "UTC" });
  const max = Math.max(...data.map((d) => d.value));
  // three clean ticks: 0, half, top (rounded up to a tidy number)
  const top = max > 0 ? niceCeil(max) : 100_00;
  const last = data.length - 1;

  return (
    <div className="mt-4">
      <div className="relative h-48" role="img" aria-label={`Won revenue by month. ${label(data[last].month, "long")}: ${m(data[last].value)}.`}>
        {[1, 0.5, 0].map((f) => (
          <div key={f} className="absolute inset-x-0 flex items-center gap-2" style={{ bottom: `${f * 100}%`, transform: "translateY(50%)" }} aria-hidden>
            <span className="tabular w-12 shrink-0 text-right text-[11px] text-muted-foreground">{compact(top * f)}</span>
            <span className="h-px flex-1 bg-border" />
          </div>
        ))}
        <div className="absolute inset-y-0 right-0 left-14 flex items-end justify-between gap-0.5">
          {data.map((d, i) => (
            <div key={d.month} tabIndex={0} aria-label={`${label(d.month, "long")}: ${m(d.value)}`}
              className="group relative flex h-full flex-1 items-end justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {i === last && d.value > 0 && (
                <span className="tabular absolute text-[11px] font-medium" style={{ bottom: `calc(${(d.value / top) * 100}% + 4px)` }}>{compact(d.value)}</span>
              )}
              <div className={i === last ? "w-full max-w-6 rounded-t bg-primary" : "w-full max-w-6 rounded-t bg-[#c3cad8] transition-colors group-hover:bg-[#9aa3b5] dark:bg-[#2f3a52] dark:group-hover:bg-[#46526d]"}
                style={{ height: d.value > 0 ? `max(2px, ${(d.value / top) * 100}%)` : 0 }} />
              <span className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-md border bg-popover px-2 py-1 text-xs whitespace-nowrap group-hover:block group-focus-visible:block ${i < data.length / 2 ? "left-0" : "right-0"}`}>
                <span className="text-muted-foreground">{label(d.month, "long")}</span> <span className="tabular font-medium">{m(d.value)}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 ml-14 flex justify-between gap-0.5" aria-hidden>
        {data.map((d, i) => <span key={d.month} className={`flex-1 text-center text-[11px] text-muted-foreground ${i % 2 && i !== last ? "hidden sm:block" : ""}`}>{label(d.month)}</span>)}
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Show as table</summary>
        <table className="tabular mt-2 w-full">
          <thead><tr className="border-b text-left text-muted-foreground"><th className="py-1.5 font-normal">Month</th><th className="py-1.5 text-right font-normal">Won</th></tr></thead>
          <tbody>{[...data].reverse().map((d) => <tr key={d.month} className="border-b last:border-0"><td className="py-1.5">{label(d.month, "long")}</td><td className="py-1.5 text-right">{m(d.value)}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  );
}

/** Rounds up to 1, 2, 2.5 or 5 times a power of ten, so axis ticks read cleanly. */
function niceCeil(n: number) {
  const p = 10 ** Math.floor(Math.log10(n));
  return ([1, 2, 2.5, 5, 10].find((s) => s * p >= n) ?? 10) * p;
}
