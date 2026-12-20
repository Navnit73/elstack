// All money is integer minor units (cents/paise). Never store or add floats.

export type Minor = number;

/** Round half away from zero to an integer minor amount. */
export function roundMinor(n: number): Minor {
  return n < 0 ? -Math.round(-n) : Math.round(n);
}

/** Parse user input like "1,234.50" into minor units. Returns null for junk. */
export function toMinor(input: string | number, decimals = 2): Minor | null {
  const s = typeof input === "number" ? String(input) : input.replace(/[,\s]/g, "").replace(/^[^\d.-]+/, "");
  if (!/^-?\d*(\.\d*)?$/.test(s) || s === "" || s === "-" || s === ".") return null;
  return roundMinor(Number(s) * 10 ** decimals);
}

export function fromMinor(minor: Minor, decimals = 2): number {
  return minor / 10 ** decimals;
}

const fmtCache = new Map<string, Intl.NumberFormat>();
export function formatMoney(minor: Minor, currency = "USD", locale = "en-US"): string {
  const key = `${currency}|${locale}`;
  let f = fmtCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, { style: "currency", currency });
    fmtCache.set(key, f);
  }
  const decimals = f.resolvedOptions().maximumFractionDigits ?? 2;
  return f.format(fromMinor(minor, decimals));
}

/** Basis points: 825 = 8.25%. Used for tax and markup so rates stay integers. */
export type Bps = number;
export const pctToBps = (pct: number): Bps => Math.round(pct * 100);
export const bpsToPct = (bps: Bps): number => bps / 100;
