import type { Metadata } from "next";
import { getTenant } from "@/server/tenant";
import { templatesRepo } from "@/server/repositories/library";
import { plain } from "@/server/repositories/base";
import { PageBody, PageHeader } from "@/components/layout/Page";
import { TemplatesClient, type TemplateView } from "./TemplatesClient";

export const metadata: Metadata = { title: "Templates" };

export default async function TemplatesPage() {
  const t = await getTenant();
  const list = await templatesRepo.list(t);
  const role = t.role;
  return (
    <>
      <PageHeader title="Templates" description="Reusable quotes with sections, lines and terms already filled in." />
      <PageBody>
        <TemplatesClient
          templates={plain(list) as unknown as TemplateView[]}
          currency={t.org.currency ?? "USD"}
          locale={t.org.locale ?? "en-US"}
          defaultLayout={(t.org.pdfLayout ?? "classic") as "classic" | "modern" | "compact"}
          canEdit={role !== "viewer"}
          canDelete={role === "owner" || role === "admin"}
        />
      </PageBody>
    </>
  );
}
