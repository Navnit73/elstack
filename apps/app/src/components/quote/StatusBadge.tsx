import type { QuoteStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

const STYLES: Record<QuoteStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  sent: "bg-primary-soft text-primary",
  viewed: "bg-[#fef3c7] text-[#92400e] dark:bg-[#422006] dark:text-[#fcd34d]",
  accepted: "bg-[#dcfce7] text-[#166534] dark:bg-[#052e16] dark:text-[#86efac]",
  declined: "bg-[#fee2e2] text-[#991b1b] dark:bg-[#450a0a] dark:text-[#fca5a5]",
  expired: "bg-muted text-muted-foreground line-through",
  invoiced: "bg-[#ede9fe] text-[#5b21b6] dark:bg-[#2e1065] dark:text-[#c4b5fd]",
  paid: "bg-success text-white",
};

export function StatusBadge({ status, className }: { status: QuoteStatus; className?: string }) {
  return <span className={cn("inline-flex h-6 items-center rounded-md px-2 text-xs font-medium capitalize", STYLES[status], className)}>{status}</span>;
}
