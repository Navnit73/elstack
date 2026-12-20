import type { Metadata } from "next";
import { getTenant } from "@/server/tenant";
import { assembliesRepo } from "@/server/repositories/library";
import { plain } from "@/server/repositories/base";
import { PageBody, PageHeader } from "@/components/layout/Page";
import { AssembliesClient, type AssemblyView } from "./AssembliesClient";

export const metadata: Metadata = { title: "Assemblies" };

export default async function AssembliesPage() {
  const t = await getTenant();
  const list = await assembliesRepo.list(t);
  return (
    <>
      <PageHeader title="Assemblies" description="Reusable bundles of lines. Insert them from the quote builder's Add item sheet." />
      <PageBody>
        <AssembliesClient
          assemblies={plain(list) as unknown as AssemblyView[]}
          currency={t.org.currency ?? "USD"}
          locale={t.org.locale ?? "en-US"}
          canEdit={t.role !== "viewer"}
          canDelete={t.role === "owner" || t.role === "admin"}
        />
      </PageBody>
    </>
  );
}
