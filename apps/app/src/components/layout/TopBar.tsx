"use client";
import { getJson } from "@/lib/http";
import { Fragment } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { markNotificationsSeenAction } from "@/app/(app)/notifications/actions";
import { switchOrgAction } from "@/app/(app)/settings/team/actions";
import { Bell, Building2, Calculator, ChartColumn, Check, ChevronDown, ChevronRight, CreditCard, House, LogOut, Receipt, Users, Wallet, Zap } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "./ThemeToggle";
import { LinkButton } from "@/components/ui/link-button";
import { HelpButton } from "./HelpButton";
import { CONTAINER } from "./Page";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/format";

const LABEL: Record<string, string> = {
  dashboard: "Dashboard", quotes: "Quotes", invoices: "Invoices", reports: "Reports", new: "New quote", customers: "Customers", "price-book": "Price book",
  assemblies: "Assemblies", templates: "Templates", settings: "Settings", business: "Business & branding", team: "Team",
  billing: "Billing", payments: "Payments", integrations: "Integrations", activity: "Activity", versions: "Version history", preview: "Preview",
  takeoff: "Takeoff", receivables: "Receivables", documents: "Estimate documents", statement: "Statement",
};
// Mongo ids in the URL: name them by the list they belong to
const ITEM: Record<string, string> = { quotes: "Quote", customers: "Customer", invoices: "Invoice", receivables: "Statement" };
const HREF: Record<string, string> = { "/settings": "/settings/business" };

export function crumbs(path: string) {
  const parts = path.split("/").filter(Boolean);
  return parts.map((p, i) => {
    const href = "/" + parts.slice(0, i + 1).join("/");
    const label = /^[a-f0-9]{24}$/.test(p) ? (ITEM[parts[i - 1]] ?? "Details") : (LABEL[p] ?? p.replace(/-/g, " "));
    return { key: href, href: HREF[href] ?? href, label };
  });
}

type Notice = { id: string; quoteId: string; text: string; title: string; at: string; unread: boolean };
type Feed = { items: Notice[]; unread: number };

// one spacing for every header menu: 6px frame, 10px side padding, 10px icon gap
const menuItem = "h-9 gap-2.5 px-2.5 [&_svg]:text-muted-foreground";
const menuSep = "-mx-1.5 my-1.5";

const iconBtn = "flex size-11 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:size-9";

function Notifications() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data } = useQuery<Feed>({ queryKey: ["notifications"], queryFn: () => getJson<Feed>("/api/notifications"), refetchInterval: 60_000 });
  const items = data?.items ?? [];
  const unread = data?.unread ?? 0;
  // Read state lives on the server per user. The dots stay visible while the menu is open; the badge clears at once.
  const markSeen = (open: boolean) => {
    if (!open || !unread) return;
    qc.setQueryData<Feed>(["notifications"], (d) => (d ? { ...d, unread: 0 } : d));
    void markNotificationsSeenAction();
  };
  return (
    <DropdownMenu onOpenChange={markSeen}>
      <DropdownMenuTrigger className={cn(iconBtn, "relative")} aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}>
        <Bell className="size-4" />
        {unread > 0 && (
          <span className="tabular absolute top-1.5 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-medium text-accent-foreground ring-2 ring-card md:top-0.5 md:right-0" aria-hidden>
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-1.5">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2.5 pt-1.5 pb-2">Notifications</DropdownMenuLabel>
          {items.length === 0 && <p className="px-2.5 py-6 text-center text-sm text-muted-foreground">Customer views, accepts and comments, follow-ups and expired quotes show up here</p>}
          {items.map((n) => (
            <DropdownMenuItem key={n.id} onClick={() => router.push(`/quotes/${n.quoteId}`)} className="items-start gap-2.5 px-2.5 py-2">
              <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.unread ? "bg-accent" : "bg-transparent")} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate", n.unread && "font-medium")}>{n.text}</span>
                <span className="block truncate text-xs text-muted-foreground">{n.title ? `${n.title} · ` : ""}{timeAgo(n.at)}</span>
              </span>
              {n.unread && <span className="sr-only">(new)</span>}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export type HeaderUser = { name: string; email: string; role: string; orgId: string; orgs: { id: string; name: string; role: string }[]; canUpgrade: boolean };

function Profile({ user, signOutAction }: { user: HeaderUser; signOutAction: () => Promise<void> }) {
  const router = useRouter();
  const initials = user.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-11 items-center gap-2 rounded-lg px-1 transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:h-9 md:pr-2" aria-label="Account">
        <span className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground md:size-7">{initials}</span>
        <span className="hidden max-w-40 truncate text-sm md:block">{user.name}</span>
        <ChevronDown className="hidden size-4 text-muted-foreground md:block" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 p-1.5">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2.5 pt-1.5 pb-2.5">
            <span className="block truncate text-sm font-medium text-foreground">{user.name}</span>
            <span className="mt-0.5 block truncate font-normal">{user.email}</span>
            <span className="mt-1.5 block font-normal capitalize">{user.role}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        {user.orgs.length > 1 && (
          <>
            <DropdownMenuSeparator className={menuSep} />
            <DropdownMenuGroup>
              <DropdownMenuLabel className="px-2.5 pt-1 pb-1.5">Switch business</DropdownMenuLabel>
              {user.orgs.map((o) => (
                <DropdownMenuItem key={o.id} className={menuItem} onClick={() => o.id !== user.orgId && void switchOrgAction(o.id)}>
                  <span className="min-w-0 flex-1 truncate">{o.name}</span>
                  {o.id === user.orgId && <Check className="text-primary" aria-label="current" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </>
        )}
        <DropdownMenuSeparator className={menuSep} />
        {/* phones have no sidebar and the bottom tabs are full: reach these from here */}
        <DropdownMenuItem className={cn(menuItem, "md:hidden")} onClick={() => router.push("/takeoff")}><Calculator /> Takeoff</DropdownMenuItem>
        <DropdownMenuItem className={cn(menuItem, "md:hidden")} onClick={() => router.push("/invoices")}><Receipt /> Invoices</DropdownMenuItem>
        <DropdownMenuItem className={cn(menuItem, "md:hidden")} onClick={() => router.push("/receivables")}><Wallet /> Receivables</DropdownMenuItem>
        {(user.role === "owner" || user.role === "admin") && <DropdownMenuItem className={cn(menuItem, "md:hidden")} onClick={() => router.push("/reports")}><ChartColumn /> Reports</DropdownMenuItem>}
        <DropdownMenuItem className={menuItem} onClick={() => router.push("/settings/business")}><Building2 /> Business & branding</DropdownMenuItem>
        <DropdownMenuItem className={menuItem} onClick={() => router.push("/settings/team")}><Users /> Team</DropdownMenuItem>
        <DropdownMenuItem className={menuItem} onClick={() => router.push("/settings/billing")}><CreditCard /> Billing</DropdownMenuItem>
        <DropdownMenuSeparator className={menuSep} />
        <DropdownMenuItem className={menuItem} onClick={() => signOutAction()}><LogOut /> Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Thin app header: breadcrumbs, theme, notifications, account. */
export function TopBar({ user, signOutAction }: { user: HeaderUser; signOutAction: () => Promise<void> }) {
  const pathname = usePathname();
  const items = crumbs(pathname);
  return (
    <header className="sticky top-0 z-30 border-b bg-card print:hidden">
      <div className={cn(CONTAINER, "flex h-14 items-center gap-2")}>
        <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
          <ol className="flex items-center gap-1.5 text-sm">
            <li className="-ml-2 shrink-0">
              <Link href="/dashboard" aria-label="Home" className="flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"><House className="size-4" /></Link>
            </li>
            {items.map((c, i) => (
              <Fragment key={c.key}>
                <li aria-hidden className="shrink-0 text-muted-foreground/60"><ChevronRight className="size-3.5" /></li>
                <li className={cn("min-w-0", i < items.length - 1 && "hidden shrink-0 sm:block")}>
                  {i === items.length - 1
                    ? <span aria-current="page" className="block truncate font-medium">{c.label}</span>
                    : <Link href={c.href} className="text-muted-foreground transition-colors hover:text-foreground">{c.label}</Link>}
                </li>
              </Fragment>
            ))}
          </ol>
        </nav>
        {user.canUpgrade && pathname !== "/settings/billing" && (
          <LinkButton href="/settings/billing" variant="accent" size="sm" className="mr-1 px-3"><Zap /> Upgrade</LinkButton>
        )}
        <ThemeToggle />
        <HelpButton />
        <Notifications />
        <Profile user={user} signOutAction={signOutAction} />
      </div>
    </header>
  );
}
