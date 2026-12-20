// Single source of truth for plan limits. Enforced server-side only.
// Paid plans via Dodo Payments since 2026-12-11 (server/services/billing.ts keeps `subscription` in sync).
export type Plan = "free" | "pro" | "team";
export type Feature = "unlimitedQuotes" | "esign" | "customBranding" | "reminders" | "options" | "invoices" | "team" | "reports" | "integrations" | "ai";

const PRO: Feature[] = ["unlimitedQuotes", "esign", "customBranding", "reminders", "options", "invoices"];
export const PLAN_LIMITS: Record<Plan, { quotesPerMonth: number; users: number; aiDraftsPerDay: number; features: Feature[] }> = {
  free: { quotesPerMonth: 10, users: 1, aiDraftsPerDay: 0, features: ["esign", "customBranding"] },
  pro: { quotesPerMonth: Infinity, users: 1, aiDraftsPerDay: 0, features: PRO },
  team: { quotesPerMonth: Infinity, users: 5, aiDraftsPerDay: 50, features: [...PRO, "team", "reports", "integrations", "ai"] },
};

export const PLAN_LABEL: Record<Plan, string> = { free: "Free", pro: "Pro", team: "Team" };

export type SubscriptionLike = { plan?: Plan | null; status?: string | null } | null | undefined;

/** past_due is Dodo's renewal grace period, so access stays; on_hold, paused and canceled fall back to free. */
export function effectivePlan(sub: SubscriptionLike): Plan {
  if (!sub?.plan || sub.plan === "free") return "free";
  return sub.status === "active" || sub.status === "trialing" || sub.status === "past_due" ? sub.plan : "free";
}

export const limits = (sub: SubscriptionLike) => PLAN_LIMITS[effectivePlan(sub)];
export const can = (sub: SubscriptionLike, feature: Feature) => limits(sub).features.includes(feature);

export class PlanLimitError extends Error {
  name = "PlanLimitError";
  constructor(public feature: string) {
    super(`Your plan doesn't include ${feature}. Upgrade in Settings, Billing.`);
  }
}

export function requireFeature(sub: SubscriptionLike, feature: Feature, what: string) {
  if (!can(sub, feature)) throw new PlanLimitError(what);
}
