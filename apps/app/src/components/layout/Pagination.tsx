import Link from "next/link";

export function Pagination({ page, pages, total, params }: { page: number; pages: number; total: number; params: Record<string, string | undefined> }) {
  if (pages <= 1) return null;
  const href = (p: number) => `?${new URLSearchParams(Object.entries({ ...params, page: String(p) }).filter(([, v]) => v) as [string, string][])}`;
  return (
    <nav className="flex items-center justify-between text-sm" aria-label="Pagination">
      <span className="text-muted-foreground">{total} total · page {page} of {pages}</span>
      <div className="flex gap-2">
        {page > 1 && <Link href={href(page - 1)} className="flex h-10 items-center rounded-lg border bg-card px-4">Previous</Link>}
        {page < pages && <Link href={href(page + 1)} className="flex h-10 items-center rounded-lg border bg-card px-4">Next</Link>}
      </div>
    </nav>
  );
}
