"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Circle, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { startHiddenCookie, type startProgress } from "@/lib/gettingStarted";
import { cn } from "@/lib/utils";

export function GettingStarted({ progress, orgId }: { progress: ReturnType<typeof startProgress>; orgId: string }) {
  const router = useRouter();
  const { steps, done } = progress;
  const hide = () => {
    document.cookie = `${startHiddenCookie(orgId)}=1; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };
  return (
    <section className="rounded-xl border bg-card" aria-labelledby="start-title">
      <div className="flex items-start gap-3 p-4 pb-3 md:p-5 md:pb-4">
        <div className="min-w-0 flex-1">
          <h2 id="start-title" className="font-medium">Getting started</h2>
          <p className="mt-1 text-sm text-muted-foreground">How Quoteasily works, from your prices to getting paid. Steps tick off as you do them.</p>
        </div>
        <Button variant="ghost" size="sm" onClick={hide}>Hide</Button>
      </div>
      <div className="flex items-center gap-3 px-4 pb-3 md:px-5">
        <ol className="flex flex-1 gap-1" aria-hidden>
          {steps.map((s) => <li key={s.key} className={cn("h-1.5 flex-1 rounded-full", s.done ? "bg-primary" : "bg-border")} />)}
        </ol>
        <p className="tabular shrink-0 text-xs text-muted-foreground">{done} of {steps.length} done</p>
      </div>
      <ol className="divide-y border-t">
        {steps.map((s, i) => (
          <li key={s.key}>
            <Link href={s.href} className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 active:bg-muted md:px-5">
              {s.done ? <CircleCheck className="size-5 shrink-0 text-success" /> : <Circle className="size-5 shrink-0 text-muted-foreground" />}
              <div className="min-w-0 flex-1">
                <p className={cn("text-sm font-medium", s.done && "text-muted-foreground")}>
                  <span className="sr-only">{s.done ? "Done: " : `Step ${i + 1}: `}</span>{s.title}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">{s.body}</p>
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
