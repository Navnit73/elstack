import { formatMoney } from "@/lib/money";

export const money = (org: { currency?: string | null; locale?: string | null }) => (minor: number) => formatMoney(minor, org.currency ?? "USD", org.locale ?? "en-US");

export function timeAgo(d: Date | string) {
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "just now";
  const units: [number, string][] = [[60, "min"], [3600, "hr"], [86400, "day"], [604800, "wk"]];
  for (let i = units.length - 1; i >= 0; i--) if (s >= units[i][0]) { const n = Math.floor(s / units[i][0]); return `${n} ${units[i][1]}${n > 1 ? "s" : ""} ago`; }
  return "just now";
}

export const ACTIVITY_LABEL: Record<string, string> = {
  created: "created", sent: "sent", viewed: "viewed by customer", accepted: "accepted", declined: "declined", commented: "got a comment", signature_cleared: "edited after signing (signature cleared)", expired: "expired", follow_up_sent: "follow-up emailed to customer", invoiced: "invoiced", payment_recorded: "payment recorded", payment_removed: "payment removed", voided: "voided", version_restored: "restored an earlier version",
};
