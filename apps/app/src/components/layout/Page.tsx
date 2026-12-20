import { cn } from "@/lib/utils";

/** Header and body share one container, so titles line up with the content under them. */
export const CONTAINER = "mx-auto w-full max-w-6xl px-4 md:px-8";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className={cn(CONTAINER, "flex flex-wrap items-start justify-between gap-3 pt-6 md:pt-8")}>
      {/* title pinned to the top; min-h matches a button so every header is at least as tall */}
      <div className="min-h-11 min-w-0">
        <h1 className="text-xl font-medium md:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function PageBody({ children, className }: { children: React.ReactNode; className?: string }) {
  // one rhythm on every page: 16px between blocks, 24px under the title
  return <div className={cn(CONTAINER, "enter flex flex-col gap-4 py-6 md:pb-8", className)}>{children}</div>;
}

export function EmptyState({ icon, title, body, action }: { icon?: React.ReactNode; title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed bg-card px-6 py-12 text-center">
      {icon && <div className="mb-3 text-muted-foreground">{icon}</div>}
      <h2 className="font-medium">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
