import { FileSignature, Send, Smartphone } from "lucide-react";
import { Logo } from "@/components/layout/Logo";

// Keep these true to what the app does today (see CLAUDE.md copy rules on the marketing site).
const STEPS = [
  { icon: Smartphone, title: "Count it on your phone", body: "Use the electrical takeoff for wire, conduit, boxes, breakers and labor, or price from your own book." },
  { icon: Send, title: "Send it before you leave", body: "Email it or share the link by text. You see when your customer opens it." },
  { icon: FileSignature, title: "Get it signed online", body: "Your customer accepts and signs from any phone, and you both get the signed PDF." },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-sidebar p-12 text-sidebar-foreground lg:flex xl:p-16" aria-label="About ElStacks for electricians">
        <Logo onDark />
        <div className="max-w-md">
          <h2 className="text-3xl leading-tight font-medium text-white">Electrical quotes built from device counts, signed before you leave the driveway.</h2>
          <ul className="mt-10 space-y-7">
            {STEPS.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white/10 text-accent"><Icon className="size-5" /></span>
                <span>
                  <span className="block font-medium text-white">{title}</span>
                  <span className="mt-1 block text-sm text-white/70">{body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-white/60">Pro and Team plans start with a 3-day free trial.</p>
      </section>

      <section className="flex flex-col px-5 py-8 sm:px-8 lg:justify-center lg:py-12">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <Logo />
            <p className="mt-3 text-sm text-muted-foreground">Build quotes on your phone, send them on the spot and get them signed online.</p>
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
