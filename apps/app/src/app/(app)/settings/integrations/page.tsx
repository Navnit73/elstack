import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTenant } from "@/server/tenant";
import { can } from "@/lib/limits";
import { UpgradeState } from "@/components/UpgradeState";
import { Organization } from "@/models/Organization";
import { WEBHOOK_EVENTS } from "@/server/services/integrations";
import { PageBody, PageHeader, EmptyState } from "@/components/layout/Page";
import { SettingsNav } from "../nav";
import { IntegrationsPanel } from "./IntegrationsPanel";

export const metadata: Metadata = { title: "Integrations" };

export default async function IntegrationsPage() {
  const t = await getTenant();
  const manager = t.role === "owner" || t.role === "admin";
  const org = manager ? await Organization.findById(t.orgId).select("calendarToken webhooks").lean() : null;
  const h = await headers();
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const fmt = (d?: Date | null) => d?.toLocaleString(t.org.locale ?? "en-US", { dateStyle: "medium", timeStyle: "short", timeZone: t.org.timezone ?? undefined });
  return (
    <>
      <PageHeader title="Settings" />
      <PageBody>
        <SettingsNav current="integrations" />
        {!can(t.org.subscription, "integrations") ? (
          <UpgradeState title="Integrations come with the Team plan" body="QuickBooks exports, the calendar feed and webhooks. Upgrade to Team to turn them on." />
        ) : !manager || !org ? (
          <EmptyState title="Integrations are for owners and admins" body="Ask an owner or admin to set up exports, the calendar feed or webhooks." />
        ) : (
          <IntegrationsPanel
            calendarUrl={org.calendarToken ? `${base}/api/public/calendar/${org.calendarToken}.ics` : null}
            events={WEBHOOK_EVENTS}
            hooks={(org.webhooks ?? []).map((w) => ({ id: String(w._id), url: w.url, secret: w.secret, events: w.events, lastStatus: w.lastStatus ?? null, lastError: w.lastError ?? null, lastAt: fmt(w.lastAt) ?? null }))}
          />
        )}
      </PageBody>
    </>
  );
}
