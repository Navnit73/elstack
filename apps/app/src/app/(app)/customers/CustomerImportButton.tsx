"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import { toast } from "sonner";
import { Upload } from "lucide-react";
import { importCustomersAction } from "./actions";

/** Client-side parse, server-side validation: same pattern as the price-book importer. */
export function CustomerImportButton({ canEdit }: { canEdit: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!canEdit) return null;
  const onImport = (file: File) =>
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.replace(/^\uFEFF/, "").trim().toLowerCase(),
      complete: ({ data }) => start(async () => {
        const res = await importCustomersAction(data);
        if (!res.ok) return void toast.error(res.error);
        toast.success(`Imported ${res.data.imported} customer${res.data.imported === 1 ? "" : "s"}${res.data.skipped ? `, skipped ${res.data.skipped}` : ""}`, {
          description: res.data.errors.slice(0, 3).join("\n") || undefined,
        });
        router.refresh();
      }),
    });

  return (
    <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border bg-card px-4 text-sm font-medium hover:bg-muted aria-disabled:opacity-60" aria-disabled={pending}>
      <Upload className="size-4" /> {pending ? "Importing…" : "Import CSV"}
      <input type="file" accept=".csv,text/csv" className="sr-only" disabled={pending}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onImport(f); e.target.value = ""; }} />
    </label>
  );
}
