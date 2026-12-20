// Receivables aging, statement finance charges and timezone-safe calendar-day helpers.
// Money is integer minor units. All calendar decisions are made in the business's timezone.
import { roundMinor } from "@/lib/money";

export const AGE_BUCKETS = ["current", "1-30", "31-60", "61-90", "91+"] as const;
export type AgeBucket = (typeof AGE_BUCKETS)[number];

export type FinanceTerms = { enabled: boolean; monthlyBps: number; graceDays: number; caption: string };

const DAY = 86_400_000;

const dateKeyFormatters = new Map<string, Intl.DateTimeFormat>();
const partsFormatters = new Map<string, Intl.DateTimeFormat>();

const dateKeyFormatter = (tz: string) => {
  let f = dateKeyFormatters.get(tz);
  if (!f) dateKeyFormatters.set(tz, (f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })));
  return f;
};
const partsFormatter = (tz: string) => {
  let f = partsFormatters.get(tz);
  if (!f) {
    partsFormatters.set(tz, (f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    })));
  }
  return f;
};

/** The calendar day ("YYYY-MM-DD") at an instant, in the given IANA timezone. */
export function dateKeyInTz(d: Date, tz = "UTC"): string {
  try {
    const parts = dateKeyFormatter(tz).formatToParts(d);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
    return `${get("year")}-${get("month")}-${get("day")}`;
  } catch {
    // An invalid timezone should not break billing pages; UTC is the safe fallback.
    const parts = dateKeyFormatter("UTC").formatToParts(d);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
    return `${get("year")}-${get("month")}-${get("day")}`;
  }
}

const dayNumber = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / DAY;
};

/** Whole calendar days past the due date (negative means not yet due), in the business's timezone. */
export function daysPastDue(dueDate: Date | null | undefined, asOf: Date, tz = "UTC"): number {
  if (!dueDate) return 0;
  return Math.round(dayNumber(dateKeyInTz(asOf, tz)) - dayNumber(dateKeyInTz(new Date(dueDate), tz)));
}

export function ageBucket(days: number): AgeBucket {
  if (days <= 0) return "current";
  if (days <= 30) return "1-30";
  if (days <= 60) return "31-60";
  if (days <= 90) return "61-90";
  return "91+";
}

/** Offset (local wall time minus UTC) in milliseconds at an instant. */
function offsetMs(instant: Date, tz: string): number {
  const parts = partsFormatter(tz).formatToParts(instant);
  const n = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const localAsUtc = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"));
  return localAsUtc - instant.getTime();
}

/**
 * The UTC instant of a local calendar date and time in a timezone. Used for date-range filters
 * so "to 15 December" means the whole day where the business is, not where the server is.
 */
export function zonedTimeToUtc(dateKey: string, time: string, tz: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  const [hh, mm, ss] = time.split(":").map(Number);
  const target = Date.UTC(y, m - 1, d, hh, mm, ss);
  // Two passes are needed around a DST transition, where the offset itself changes the instant.
  let at = target - offsetMs(new Date(target), tz);
  at = target - offsetMs(new Date(at), tz);
  return new Date(at);
}

const nextDateKey = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + DAY).toISOString().slice(0, 10);
};

/** First millisecond of a local calendar day. */
export const zonedDayStart = (dateKey: string, tz: string) => zonedTimeToUtc(dateKey, "00:00:00", tz);
/** Last millisecond of a local calendar day. */
export const zonedDayEnd = (dateKey: string, tz: string) => new Date(zonedDayStart(nextDateKey(dateKey), tz).getTime() - 1);
/** First day of the month containing `d`, as a date key in the timezone. */
export const monthStartKeyInTz = (d: Date, tz: string) => `${dateKeyInTz(d, tz).slice(0, 8)}01`;

/**
 * Finance charge on one open invoice, as of a date. The monthly rate is divided by 30 and charged
 * for the days beyond the grace period. Returns minor units.
 */
export function financeCharge(dueDate: Date | null | undefined, balance: number, terms: FinanceTerms, asOf: Date, tz = "UTC"): number {
  if (!terms.enabled || terms.monthlyBps <= 0 || balance <= 0) return 0;
  const overdue = daysPastDue(dueDate, asOf, tz) - Math.max(0, terms.graceDays);
  if (overdue <= 0) return 0;
  return roundMinor(balance * (terms.monthlyBps / 10000) * (overdue / 30));
}

export function termsFromOrg(org: { financeChargeEnabled?: boolean | null; financeChargeBps?: number | null; financeChargeGraceDays?: number | null; financeChargeCaption?: string | null }): FinanceTerms {
  return {
    enabled: org.financeChargeEnabled === true,
    monthlyBps: org.financeChargeBps ?? 150,
    graceDays: org.financeChargeGraceDays ?? 10,
    caption: org.financeChargeCaption || "Finance charge",
  };
}
