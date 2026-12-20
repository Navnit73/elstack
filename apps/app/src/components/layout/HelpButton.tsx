"use client";
import { usePathname } from "next/navigation";
import { CircleHelp } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { helpFor } from "@/lib/help";
import { cn } from "@/lib/utils";

/** "?" button: how to use the current page. Renders nothing on pages without help text. */
export function HelpButton({ className }: { className?: string }) {
  const help = helpFor(usePathname());
  if (!help) return null;
  return (
    <Sheet>
      <SheetTrigger
        aria-label={`How to use ${help.title}`}
        className={cn("flex size-11 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:size-9", className)}
      >
        <CircleHelp className="size-4" />
      </SheetTrigger>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto sm:max-w-md">
        <SheetHeader className="gap-1 border-b px-6 pt-6 pb-5">
          <p className="text-xs text-muted-foreground">How to use</p>
          <SheetTitle className="text-lg">{help.title}</SheetTitle>
          <SheetDescription>{help.intro}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-6 px-6 py-6">
          <ol className="flex flex-col gap-4">
            {help.steps.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="tabular flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-medium text-primary">{i + 1}</span>
                <span className="pt-0.5 leading-relaxed">{s}</span>
              </li>
            ))}
          </ol>
          {help.tips && (
            <div className="rounded-xl border bg-muted/50 p-4">
              <p className="text-sm font-medium">Good to know</p>
              <ul className="mt-2 flex list-disc flex-col gap-2 pl-4 text-muted-foreground">
                {help.tips.map((t, i) => <li key={i} className="leading-relaxed">{t}</li>)}
              </ul>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
