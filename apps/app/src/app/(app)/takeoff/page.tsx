import type { Metadata } from "next";
import { getTenant } from "@/server/tenant";
import { takeoffCatalogFor } from "@/server/services/electrical";
import { customersRepo } from "@/server/repositories/customers";
import { PageBody, PageHeader, EmptyState } from "@/components/layout/Page";
import { TakeoffPageClient } from "./TakeoffPageClient";

export const metadata: Metadata = { title: "Electrical takeoff" };

export default async function TakeoffPage({ searchParams }: { searchParams: Promise<{ customer?: string }> }) {
  const t = await getTenant();
  if (t.role === "viewer") {
    return (
      <>
        <PageHeader title="Electrical takeoff" />
        <PageBody><EmptyState title="You have view-only access" body="Ask an owner or admin to change your role to estimator to build a takeoff and a quote." /></PageBody>
      </>
    );
  }
  const sp = await searchParams;
  const [catalog, customers, selected] = await Promise.all([
    takeoffCatalogFor(t),
    customersRepo.options(t),
    sp.customer ? customersRepo.get(t, sp.customer) : null,
  ]);
  return (
    <>
      <PageHeader title="Electrical takeoff" description="Count devices, pick a wiring method and wire size, and let the materials follow." />
      <PageBody>
        <TakeoffPageClient
          catalog={catalog}
          currency={t.org.currency ?? "USD"}
          locale={t.org.locale ?? "en-US"}
          customers={customers.map((c) => ({ id: String(c._id), name: c.name }))}
          defaultCustomerId={selected ? String(selected._id) : undefined}
        />
      </PageBody>
    </>
  );
}
