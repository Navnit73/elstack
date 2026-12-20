"use client";
import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { FileText, Users, Plus, BookOpen, Settings, LayoutDashboard, Boxes, LayoutTemplate, Receipt, ChartColumn, Calculator, Wallet } from "lucide-react";
import { Logo } from "./Logo";
import { TopBar, type HeaderUser } from "./TopBar";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/quotes", label: "Quotes", icon: FileText },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/quotes/new", label: "New", icon: Plus, primary: true },
  { href: "/price-book", label: "Price book", icon: BookOpen },
  { href: "/settings/business", label: "Settings", icon: Settings },
];
const SIDEBAR = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/quotes", label: "Quotes", icon: FileText },
  { href: "/takeoff", label: "Takeoff", icon: Calculator },
  { href: "/invoices", label: "Invoices", icon: Receipt },
  { href: "/receivables", label: "Receivables", icon: Wallet },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/reports", label: "Reports", icon: ChartColumn, managers: true },
  { href: "/price-book", label: "Price book", icon: BookOpen },
  { href: "/assemblies", label: "Assemblies", icon: Boxes },
  { href: "/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/settings/business", label: "Settings", icon: Settings },
];

const active = (path: string, href: string) => (href === "/quotes" ? path === "/quotes" || (path.startsWith("/quotes/") && path !== "/quotes/new") : path.startsWith(href.replace(/\/business$/, "")));

export function AppShell({ orgName, user, signOutAction, children }: { orgName: string; user: HeaderUser; signOutAction: () => Promise<void>; children: React.ReactNode }) {
  const path = usePathname();
  const canCreate = user.role !== "viewer";
  // Highlight the tapped item at once, before the next page has loaded; it settles when the URL changes.
  const [tapped, setTapped] = useState<{ href: string; from: string }>();
  const current = tapped && tapped.from === path ? tapped.href : path;
  const tap = (href: string) => (e: React.MouseEvent) => {
    if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) && href !== path) setTapped({ href, from: path });
  };
  // Only the builder and its PDF preview are full-screen. Activity and version history are normal
  // app pages: shared top bar, bottom tabs and page padding.
  const inBuilder = /^\/quotes\/[a-f0-9]{24}(?:\/preview)?$/.test(path);
  // Estimate documents have their own print toolbar and should print without the app chrome.
  const fullScreen = inBuilder || /^\/quotes\/[a-f0-9]{24}\/documents$/.test(path);
  const ownBar = fullScreen;
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[240px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-sidebar-border bg-sidebar p-4 text-sidebar-foreground md:flex print:hidden">
        <Link href="/dashboard" className="rounded-lg px-2 py-1 text-white outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"><Logo onDark /></Link>
        <p className="mt-1 truncate px-2 text-xs text-sidebar-foreground/70">{orgName}</p>
        {canCreate && <Link href="/quotes/new" className="mt-6 flex h-11 items-center justify-center gap-2 rounded-lg bg-sidebar-primary font-medium text-sidebar-primary-foreground transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none">
          <Plus className="size-4" /> New quote
        </Link>}
        <nav className="mt-6 flex flex-col gap-1" aria-label="Main">
          {SIDEBAR.filter((i) => !("managers" in i) || user.role === "owner" || user.role === "admin").map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={tap(href)} aria-current={active(path, href) ? "page" : undefined}
              className={cn("relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring", active(current, href) ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground before:absolute before:inset-y-2.5 before:left-0 before:w-0.5 before:rounded-full before:bg-sidebar-primary" : "hover:bg-sidebar-accent/60 hover:text-white")}>
              <Icon className="size-4" /> {label}
            </Link>
          ))}
        </nav>
      </aside>

      <div className={cn("min-w-0", !fullScreen && "pb-24 md:pb-0 print:pb-0")}>
        {/* builder and preview have their own top bar */}
        {!ownBar && <TopBar user={user} signOutAction={signOutAction} />}
        {children}
      </div>

      {/* Mobile bottom tabs; hidden in the builder, which has its own action bar */}
      {!fullScreen && (
        <nav aria-label="Main" className={cn("fixed inset-x-0 bottom-0 z-40 grid border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden print:hidden", canCreate ? "grid-cols-5" : "grid-cols-4")}>
          {(canCreate ? TABS : TABS.filter((t) => !("primary" in t && t.primary))).map(({ href, label, icon: Icon, primary }) =>
            primary ? (
              <Link key={href} href={href} className="flex flex-col items-center justify-center py-2" aria-label="New quote">
                <span className="flex size-12 -translate-y-3 items-center justify-center rounded-full bg-accent text-accent-foreground"><Icon className="size-6" /></span>
              </Link>
            ) : (
              <Link key={href} href={href} onClick={tap(href)} aria-current={active(path, href) ? "page" : undefined}
                className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px]", active(current, href) ? "font-medium text-primary" : "text-muted-foreground")}>
                <Icon className="size-5" /> {label}
              </Link>
            ),
          )}
        </nav>
      )}
    </div>
  );
}
