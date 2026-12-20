// "Getting started" checklist on the dashboard: the whole flow, each step ticked off by real data.
export type StartFacts = { hasLogo: boolean; hasPrices: boolean; hasCustomer: boolean; hasQuote: boolean; hasSent: boolean; hasInvoice: boolean };

// shortcut: hiding is a per-browser cookie; move it to the user record if people ask for it to follow them across devices.
// per org, so hiding it in one business (team switcher) does not hide it in another
export const startHiddenCookie = (orgId: string) => `qe_start_hidden_${orgId}`;

export const START_STEPS: { key: keyof StartFacts; title: string; body: string; href: string }[] = [
  { key: "hasLogo", title: "Add your logo", body: "It goes on your quotes, PDFs and the page your customer opens.", href: "/settings/business" },
  { key: "hasPrices", title: "Set your electrical prices", body: "Your price book holds devices, wire, conduit, breakers and labor rates, so each takeoff and quote prices itself.", href: "/price-book" },
  { key: "hasCustomer", title: "Add a customer", body: "Save their name, email and phone once, then pick them on any quote.", href: "/customers" },
  { key: "hasQuote", title: "Build your first electrical quote", body: "Start with a device takeoff or add items from your price book. Totals, tax and deposit update as you go.", href: "/quotes/new" },
  { key: "hasSent", title: "Send it", body: "Email it, or share the link by text or WhatsApp. You'll see when your customer opens it.", href: "/quotes?status=draft" },
  { key: "hasInvoice", title: "Get it accepted, then invoice", body: "Your customer accepts and signs online. Turn the accepted quote into an invoice and record payments (invoices come with Pro).", href: "/quotes?status=accepted" },
];

export function startProgress(facts: StartFacts) {
  const steps = START_STEPS.map((s) => ({ ...s, done: facts[s.key] }));
  const done = steps.filter((s) => s.done).length;
  return { steps, done, complete: done === steps.length };
}
