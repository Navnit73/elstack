import Link from "next/link";
import { cn } from "@/lib/utils";

export const SETTINGS = [
  ["business", "Business & branding"], ["team", "Team"], ["billing", "Billing"], ["integrations", "Integrations"],
] as const;

export function SettingsNav({ current }: { current: string }) {
  return (
    <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Settings">
      {SETTINGS.map(([k, l]) => (
        <Link key={k} href={`/settings/${k}`} className={cn("flex h-9 shrink-0 items-center rounded-full border px-3.5 text-sm", k === current ? "border-primary bg-primary-soft font-medium text-primary" : "bg-card text-muted-foreground")}>{l}</Link>
      ))}
    </nav>
  );
}
