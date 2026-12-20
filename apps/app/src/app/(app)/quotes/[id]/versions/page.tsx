import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTenant } from "@/server/tenant";
import { quotesRepo } from "@/server/repositories/quotes";
import { plain } from "@/server/repositories/base";
import { PageBody, PageHeader } from "@/components/layout/Page";
import { LinkButton } from "@/components/ui/link-button";
import { VersionsClient, type VersionView } from "./VersionsClient";

export const metadata: Metadata = { title: "Version history" };

export default async function VersionsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTenant();
  const q = await quotesRepo.versionList(t, id);
  if (!q) notFound();
  const versions = plain((q.versions ?? []).slice().sort((a, b) => (b.version ?? 0) - (a.version ?? 0))) as unknown as VersionView[];
  return (
    <>
      <PageHeader title="Version history" description={`${q.number} · ${q.title}`} actions={<LinkButton variant="outline" href={`/quotes/${id}`}>Back to quote</LinkButton>} />
      <PageBody>
        <VersionsClient
          quoteId={id}
          versions={versions}
          currentVersion={q.version ?? 0}
          status={q.status ?? "draft"}
          currency={t.org.currency ?? "USD"}
          locale={t.org.locale ?? "en-US"}
          timeZone={t.org.timezone ?? undefined}
          canEdit={t.role !== "viewer"}
        />
      </PageBody>
    </>
  );
}
