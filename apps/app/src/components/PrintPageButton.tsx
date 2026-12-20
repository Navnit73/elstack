"use client";
import { Printer } from "lucide-react";

export function PrintPageButton({ label = "Print / Save PDF", className = "" }: { label?: string; className?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={`flex h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium transition-colors hover:bg-muted ${className}`}>
      <Printer className="size-4" /> {label}
    </button>
  );
}
