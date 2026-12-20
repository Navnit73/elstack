"use client";
import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

// The theme lives on <html class="dark">; the inline script in app/layout.tsx applies the saved choice before paint.
const subscribe = (cb: () => void) => {
  const o = new MutationObserver(cb);
  o.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => o.disconnect();
};
const isDark = () => document.documentElement.classList.contains("dark");

function setTheme(dark: boolean) {
  const root = document.documentElement;
  root.classList.add("theme-switching");
  root.classList.toggle("dark", dark);
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
  try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch {}
}

/** Light / dark switch. `tone="sidebar"` for the ink sidebar, default for light surfaces. */
export function ThemeToggle({ tone = "surface", className }: { tone?: "surface" | "sidebar"; className?: string }) {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  const item = (on: boolean) =>
    cn(
      "flex size-10 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2 md:size-7",
      tone === "sidebar"
        ? on ? "bg-sidebar-accent text-white" : "text-sidebar-foreground hover:text-white focus-visible:ring-sidebar-ring"
        : on ? "bg-card text-foreground ring-1 ring-border" : "text-muted-foreground hover:text-foreground focus-visible:ring-ring",
    );
  return (
    <div role="group" aria-label="Theme" className={cn("inline-flex gap-0.5 rounded-lg p-0.5", tone === "sidebar" ? "border border-sidebar-border" : "bg-muted", className)}>
      <button type="button" aria-label="Light theme" aria-pressed={!dark} onClick={() => setTheme(false)} className={item(!dark)}><Sun className="size-4" /></button>
      <button type="button" aria-label="Dark theme" aria-pressed={dark} onClick={() => setTheme(true)} className={item(dark)}><Moon className="size-4" /></button>
    </div>
  );
}
