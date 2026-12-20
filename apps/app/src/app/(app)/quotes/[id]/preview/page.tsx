import type { Metadata } from "next";
import { HelpButton } from "@/components/layout/HelpButton";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { getTenant } from "@/server/tenant";
import { quotesRepo } from "@/server/repositories/quotes";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Preview" };
const LAYOUTS = ["classic", "modern", "compact"] as const;

export default async function PreviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ layout?: string }> }) {
  const { id } = await params;
  const t = await getTenant();
  const q = await quotesRepo.get(t, id);
  if (!q) notFound();
  const sp = await searchParams;
  const layout = LAYOUTS.find((l) => l === sp.layout) ?? (q.layout as (typeof LAYOUTS)[number]) ?? "classic";
  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-14 items-center gap-2 border-b bg-card px-2 md:px-4">
        <Link href={`/quotes/${id}`} aria-label="Back to quote" className="flex size-11 items-center justify-center rounded-lg hover:bg-muted"><ArrowLeft className="size-5" /></Link>
        <p className="min-w-0 flex-1 truncate font-medium">{q.number} preview</p>
        <HelpButton />
        <a href={`/api/pdf/${id}?layout=${layout}&download`} className="flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium"><Download className="size-4" /> PDF</a>
      </header>
      <nav className="flex gap-2 border-b bg-card px-3 py-2" aria-label="Layout">
        {LAYOUTS.map((l) => (
          <Link key={l} href={`?layout=${l}`} replace className={cn("flex h-9 items-center rounded-full border px-4 text-sm capitalize", l === layout ? "border-primary bg-primary-soft font-medium text-primary" : "text-muted-foreground")}>{l}</Link>
        ))}
      </nav>
      {/* Mobile browsers often can't show inline PDFs; the download button above always works. */}
      <iframe key={layout} title="Quote PDF preview" src={`/api/pdf/${id}?layout=${layout}`} className="w-full flex-1 bg-muted" />
    </div>
  );
}
