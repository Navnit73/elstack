import type { Metadata } from "next";
import { getTenant } from "@/server/tenant";
import { templatesRepo } from "@/server/repositories/library";
import { customersRepo } from "@/server/repositories/customers";
import { EmptyState, PageBody, PageHeader } from "@/components/layout/Page";
import { NewQuoteChooser } from "./NewQuoteChooser";
import { plain } from "@/server/repositories/base";

export const metadata: Metadata = { title: "New quote" };

export default async function NewQuotePage({ searchParams }: { searchParams: Promise<{ customer?: string; tutorial?: string }> }) {
  const t = await getTenant();
  const sp = await searchParams;
  const [templates, customer] = await Promise.all([templatesRepo.list(t), sp.customer ? customersRepo.get(t, sp.customer) : null]);
  if (t.role === "viewer") {
    return (
      <>
        <PageHeader title="New quote" />
        <PageBody><EmptyState title="You have view-only access" body="Ask an owner or admin to change your role to estimator if you need to create quotes." /></PageBody>
      </>
    );
  }
  return (
    <>
      <PageHeader title="New quote" description={customer ? `For ${customer.name}` : "Start blank or from one of your templates"} />
      <PageBody>
        <NewQuoteChooser templates={plain(templates).map((x) => ({ id: x._id as string, name: x.name, lines: x.sections.reduce((a, s) => a + s.items.length, 0) }))} customerId={customer ? String(customer._id) : undefined} tutorial={sp.tutorial === "1"} />
      </PageBody>
    </>
  );
}
