import type { Metadata } from "next";
import { getTenant } from "@/server/tenant";
import { can } from "@/lib/limits";
import { PageBody, PageHeader } from "@/components/layout/Page";
import { SettingsNav } from "../nav";
import { BusinessForm } from "./BusinessForm";

export const metadata: Metadata = { title: "Business settings" };

export default async function BusinessSettings() {
  const t = await getTenant();
  const o = t.org;
  return (
    <>
      <PageHeader title="Settings" />
      <PageBody>
        <SettingsNav current="business" />
        <BusinessForm canEdit={t.role === "owner" || t.role === "admin"} canFollowUps={can(t.org.subscription, "reminders")} initial={{
          name: o.name, logoUrl: o.logoUrl ?? "", brandColor: o.brandColor ?? "#2563eb", pdfLayout: (o.pdfLayout ?? "classic") as "classic",
          phone: o.phone ?? "", email: o.email ?? "", website: o.website ?? "", licenseNumber: o.licenseNumber ?? "", taxId: o.taxId ?? "",
          address: { line1: o.address?.line1 ?? "", city: o.address?.city ?? "", region: o.address?.region ?? "", postalCode: o.address?.postalCode ?? "" },
          currency: o.currency ?? "USD", defaultTaxRateBps: o.defaultTaxRateBps ?? 0, defaultMarkupBps: o.defaultMarkupBps ?? 2000,
          defaultDepositBps: o.defaultDepositBps ?? 0, defaultValidDays: o.defaultValidDays ?? 30, defaultTerms: o.defaultTerms ?? "", followUpsEnabled: o.followUpsEnabled !== false,
          financeChargeEnabled: o.financeChargeEnabled === true, financeChargeBps: o.financeChargeBps ?? 150, financeChargeGraceDays: o.financeChargeGraceDays ?? 10,
          financeChargeCaption: o.financeChargeCaption ?? "Finance charge",
        }} />
      </PageBody>
    </>
  );
}
