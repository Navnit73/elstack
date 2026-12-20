import type { JobKey } from "../site";

type Item = { t: string; d: string };
type Faq = { q: string; a: string };

export const GROUPS = {
  estimating: "Electrical estimating",
  quoting: "Electrical quoting",
} as const;

export type LandingPage = {
  slug: string;
  keyword: string; // the one compact keyword this page targets
  group: keyof typeof GROUPS;
  nav: string; // short label for menus
  title: string; // <title>, brand appended by template
  description: string;
  h1: string;
  sub: string;
  job: JobKey;
  pains: Item[];
  features: Item[];
  faqs: Faq[];
  related: string[];
  headings?: { pains?: string; features?: string; faqs?: string };
  example?: { title: string; intro: string; lines: [desc: string, qty: number, unit: string, price: number][]; note: string };
  guide?: { title: string; body: string[] };
};

// Product capabilities shared across the electrical pages. Each page picks the four that
// answer its reader's problem, and adds its own examples, FAQs and pricing guide.
export const F = {
  takeoff: { t: "Device-count takeoff", d: "Enter receptacles, switches, lights or a dedicated circuit once. The takeoff adds cable or wire, conduit, boxes, plates, breakers, fittings and labor." },
  methods: { t: "Switch wiring methods and wire sizes", d: "Move a circuit between NM, MC, EMT and PVC, or change the AWG, and the materials update without retyping a line." },
  assemblies: { t: "Unlimited electrical assemblies", d: "Reuse panel upgrades, receptacle circuits, lighting runs and EV chargers with your own variables, quantities and formulas." },
  bid: { t: "A bid summary with real margin", d: "See materials, labor, overhead, lost time, profit and target margin. Adjust labor or material prices for the whole quote or one phase." },
  docs: { t: "Bid, phase and material reports", d: "Print a job phase summary, material list, quote request or purchase order from the same estimate." },
  proposal: { t: "Proposal-ready quotes", d: "Scope, options, exclusions, warranty and terms are printed on the quote. The customer accepts and signs online." },
  invoice: { t: "Accepted quote to invoice", d: "On Pro, turn the signed scope into an invoice, set the due date, email the PDF and record payments." },
  ar: { t: "Receivables and statements", d: "On Pro, aging by customer, search, sort, print and CSV export. Statements can show finance charges." },
  address: { t: "Electrical customer book", d: "Keep homeowner, builder and property-manager contacts, job history and notes in one address book. Import and export CSV." },
  esign: { t: "Online approval and signature", d: "Customers open a link, choose an option and sign with a finger. Both sides get the signed PDF by email." },
  reminders: { t: "Automatic follow-up reminders", d: "Pro sends polite 3 and 7 day emails, plus an expiry date, so a bid never sits unanswered by accident." },
  priceBook: { t: "Your material and labor rates", d: "Wire by the foot, devices, conduit, breakers, fittings, labor hours and markups, with CSV import and export." },
  phone: { t: "Quote from the phone", d: "A phone-first builder that runs in the browser. Nothing to install, and the crew can add lines on site." },
  templates: { t: "Templates for repeat work", d: "Save scopes and terms for service changes, EV chargers, rewires and tenant improvements." },
  history: { t: "Version history", d: "Every send is saved. Restore an earlier scope when a customer changes their mind." },
  reports: { t: "Win rate and team reports", d: "See open pipeline, accepted value and results by estimator on the Team plan." },
  trial: { t: "3-day free trial", d: "Try Pro or Team free for three days, with branded PDFs, e-signature and the takeoff included. Cancel any time." },
  phases: { t: "Piece-by-piece phases", d: "Group lines into job phases and give each phase its own selling price and direct cost." },
  options: { t: "Good, better and best options", d: "Offer alternate wiring, fixture or service levels on one quote. Included on Pro." },
  terms: { t: "Deposit, terms and warranty", d: "Set a deposit amount or percent and print your inclusions, exclusions and warranty on the customer copy." },
} satisfies Record<string, Item>;

export const P = {
  spreadsheet: { t: "Spreadsheet formulas break", d: "Hidden tabs and old formulas turn a priced job into a guess, often on the day the bid is due." },
  takeoffTime: { t: "Takeoff eats the evening", d: "Counting devices and then typing every box, wire and breaker by hand is hours of duplicate work." },
  forgottenParts: { t: "Small parts go missing", d: "Boxes, plates, connectors, staples and fittings are easy to forget, and those costs come straight out of your margin." },
  laborGuess: { t: "Labor is a guess", d: "A rate per device with no hours behind it is hard to defend and harder to repeat on the next job." },
  wirePrices: { t: "Copper prices move", d: "Wire and conduit costs change. Quotes built on last quarter's prices quietly lose money." },
  slowQuote: { t: "The first clear quote wins", d: "The customer is calling three electricians. A price sent from the driveway beats one typed at midnight." },
  lostJobs: { t: "Bids go quiet", d: "No follow-up and no visibility: you never know if the customer is comparing, waiting or gone." },
  proposalLook: { t: "Proposals look homemade", d: "A texted lump sum does not show scope, inclusions or the terms that protect the job." },
  invoicing: { t: "Invoicing is a second job", d: "Retyping an accepted quote into an invoice is slow and creates mistakes." },
  receivables: { t: "Money is hard to chase", d: "Balances scatter across inboxes and paper invoices, so overdue work is found late or never." },
  inconsistent: { t: "Every estimator prices differently", d: "Without saved assemblies and labor rates, two estimators can quote the same job two ways." },
  crew: { t: "The crew cannot reuse your prices", d: "Notes on a phone or a spreadsheet on one laptop do not help the electrician quoting alone on Saturday." },
  rework: { t: "A method change means retyping", d: "Switching from NM to EMT, or upsizing wire, starts the entire material list over." },
  margin: { t: "Margin is invisible", d: "You see a sell price, not what labor and material actually cost, so a full schedule can still lose money." },
  unclearScope: { t: "Scope changes break trust", d: "A vague quote invites arguments. Clear inclusions, options and exclusions keep the job moving." },
  cost: { t: "Software cost adds up", d: "Per-user fees and setup costs are hard to justify before the next bid is won." },
  followUp: { t: "Follow-up is manual", d: "Calling every customer on a spreadsheet is easy to skip when the crew needs you." },
  tax: { t: "Tax and terms vary", d: "Different customers and jobs need different tax rates, deposits and customer pricing." },
  residential: { t: "Home jobs are too small to estimate for hours", d: "A panel swap or a few circuits can take longer to price properly than to install." },
  commercial: { t: "Commercial bids need detail", d: "General contractors want phases, quantities, exclusions and a clear base bid, not one number in an email." },
  mobile: { t: "Quoting at the kitchen table", d: "The customer is standing there. Waiting until you get back to the office loses the moment." },
  team: { t: "The office and the field don't line up", d: "Estimator prices, field changes and customer questions live in different places." },
  newBuild: { t: "New-build counts are repetitive", d: "The same receptacles, lights and home runs repeat room after room and unit after unit." },
  ev: { t: "EV loads need a careful look", d: "Charger size, panel capacity, wire size and the home run all change the price." },
  lighting: { t: "Lighting layouts are easy to underprice", d: "Switches, dimmers, boxes, plates and fixture count add up faster than a per-fixture number suggests." },
} satisfies Record<string, Item>;
