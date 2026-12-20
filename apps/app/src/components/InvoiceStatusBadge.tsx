import type { InvoiceStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

const STYLE: Record<InvoiceStatus, [string, string]> = {
  draft: ["Not sent", "bg-muted text-muted-foreground"],
  sent: ["Unpaid", "bg-primary-soft text-primary"],
  partially_paid: ["Partly paid", "bg-[#fef3c7] text-[#92400e] dark:bg-[#422006] dark:text-[#fcd34d]"],
  paid: ["Paid", "bg-[#dcfce7] text-[#166534] dark:bg-[#052e16] dark:text-[#86efac]"],
  void: ["Void", "bg-muted text-muted-foreground line-through"],
};

export function InvoiceStatusBadge({ status, className }: { status: InvoiceStatus; className?: string }) {
  const [label, style] = STYLE[status] ?? STYLE.draft;
  return <span className={cn("inline-flex h-6 items-center rounded-md px-2 text-xs font-medium", style, className)}>{label}</span>;
}
