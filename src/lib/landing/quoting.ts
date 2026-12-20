import { F, P, type LandingPage } from "./shared.ts";

// The page that owns "electrical quote software" is the vertical's main sales page. Its siblings
// target one distinct electrical quoting search each, so no two pages chase the same phrase.
export const QUOTING: Omit<LandingPage, "related">[] = [
  {
    slug: "electrical-quote-software",
    keyword: "electrical quote software",
    group: "quoting",
    nav: "Quote software",
    title: "Electrical Quote Software for Electricians",
    description: "Electrical quote software with a device-count takeoff, bid summary, online e-signature, invoices and receivables. Free plan, no card.",
    h1: "Electrical Quote Software That Prices the Job From Device Counts",
    sub: "Count the devices once. Wire, conduit, boxes, breakers, fittings and labor follow. Then check your margin, send a proposal and get it signed.",
    job: "electricalEv",
    pains: [P.slowQuote, P.takeoffTime, P.proposalLook],
    features: [F.takeoff, F.bid, F.proposal, F.invoice],
    headings: { pains: "Why electrical quotes take too long", features: "From device count to signed quote", faqs: "Electrical quote software questions" },
    example: {
      title: "A Level 2 EV charger, priced from one circuit",
      intro: "One takeoff row with a 55 ft home run and a 50A breaker builds the wire, fittings and labor that a lump-sum guess usually misses.",
      lines: [["Level 2 EV charger install", 1, "ea", 1100], ["6/2 NM-B cable", 55, "ft", 9.4], ["50A double-pole breaker", 1, "ea", 56], ["Licensed electrician", 4, "hr", 110]],
      note: "Starter prices, editable in your book. The takeoff also adds cable connectors, staples and wire connectors, and the permit is one tap away.",
    },
    guide: {
      title: "What electrical quote software should do",
      body: [
        "It should start with the electrical work, not a blank invoice. Enter the receptacles, switches, lights or dedicated circuits on a takeoff row, and the cable, conduit, boxes, plates, breakers, fittings and labor should follow. That is the difference between quoting software and a form that only adds up the lines you remembered.",
        "It should show the money that matters before you send. Your sell price is only half the story. A bid summary with materials, labor, overhead, lost time and target margin tells you whether the job is worth taking. If margin is thin, change labor or material prices for a phase, or switch the wiring method and see the materials change instantly.",
        "It should create the customer copy automatically. A quote needs scope, options, exclusions, warranty and terms, and the customer should be able to approve and sign it from a link. Quoteasily builds that page from the same estimate, so what you price is what they read.",
        "It should finish the job. An accepted quote becomes an invoice, payments are recorded against it, and receivables show who is late. For the estimating side of the same workflow, see [electrical estimating software](/electrical-estimating-software).",
      ],
    },
    faqs: [
      { q: "Does it calculate wire and conduit from devices?", a: "Yes. One takeoff row is one circuit. Enter the point count, wiring method, wire size, breaker and run lengths, and the quote adds the cable or conductors, raceway, boxes, plates, fittings, breaker and labor." },
      { q: "Can I use my own wire and labor prices?", a: "Yes. The electrical price book holds your material costs, sell prices, markups, units and labor hours. The takeoff follows your price book; the built-in catalog is only a fallback." },
      { q: "Can I send a proposal and get a signature?", a: "Yes. The customer link shows the scope, options, terms, exclusions and warranty. Your customer accepts and signs with a finger, and both sides get a signed PDF by email." },
      { q: "Does it invoice and track payments?", a: "Yes. On Pro, an accepted quote becomes an invoice. Record the payments you receive and see balances, aging and statements under Receivables." },
      { q: "Is there a free plan?", a: "Yes. The free plan includes 10 quotes a month for one person, branded PDFs, e-signature and the electrical takeoff. No credit card is needed." },
    ],
  },
 
  {
    slug: "quoting-software-for-electrician",
    keyword: "quoting software for electrician",
    group: "quoting",
    nav: "For electricians",
    title: "Quoting Software for Electricians Who Quote Alone",
    description: "Quoting software for the electrician who runs the truck, the office and the follow-up. Electrical takeoff, prices, quotes and signatures in one place.",
    h1: "Quoting Software for the Electrician Who Does It All",
    sub: "You are on the tools, the phone and the paperwork. A takeoff that builds the materials and a quote link that collects the signature save the evening.",
    job: "electricalLighting",
    pains: [P.crew, P.inconsistent, P.slowQuote],
    features: [F.priceBook, F.takeoff, F.templates, F.invoice],
    headings: { pains: "The solo electrician's paperwork problem", features: "Built for one truck, not a back office", faqs: "Questions from solo electricians" },
    example: {
      title: "A six-light installation, priced once",
      intro: "Save the circuit as an assembly and the next lighting job starts with most of the quantities already there.",
      lines: [["6 in. recessed LED light", 6, "ea", 48], ["14/2 NM-B cable", 150, "ft", 1.15], ["15A single-pole breaker", 1, "ea", 14], ["Licensed electrician", 5, "hr", 110]],
      note: "The takeoff also adds boxes, plates, wire connectors and cable staples. Edit the saved assembly to match your usual method.",
    },
    guide: {
      title: "The solo electrician's quoting routine",
      body: [
        "Keep one source of truth for prices. Your material costs, labor rate and markup belong in the price book, not in your head. Update the wire price when your supplier changes it, and every new quote starts from the new number. Existing quotes keep the price the customer saw.",
        "Reuse the work. A receptacle circuit, a lighting circuit, a panel upgrade and an EV charger are variations on a few assemblies. Save the common ones with quantities for your usual methods. On the next job, insert the assembly, change the counts, and the materials follow.",
        "Quote while the details are fresh. A phone-sized takeoff takes a minute or two, and the customer gets a clear link before you drive away. You can hand the same link to the homeowner or the builder. The quote records when it is opened, so you know who to call first.",
        "Close the loop on the same system. Once accepted, the quote becomes an invoice; you record the check or transfer and see who is still owing. The free plan covers 10 quotes a month. Pro adds the invoice step, reminders and options. Start with [electrical quote software](/electrical-quote-software).",
      ],
    },
    faqs: [
      { q: "Do I need a laptop?", a: "No. The app works on a phone, and the quote builder is designed for it. A laptop is useful for larger takeoffs but not required." },
      { q: "Can I reuse assemblies for common jobs?", a: "Yes. Save unlimited assemblies with your own items, quantities, variables and formulas, then insert them from the quote builder." },
      { q: "Can I use my own labor rate?", a: "Yes. Set your hourly labor price in the price book and use it in the takeoff. You can also change any line on an individual quote." },
      { q: "Is follow-up included?", a: "Automatic 3 and 7 day follow-up emails are part of Pro. On Free you can still see when a quote is opened and send a new message yourself." },
      { q: "Does the free plan include the takeoff?", a: "Yes. The takeoff, price book, branded quotes, e-signature and 10 quotes a month are in the free plan." },
    ],
  },
  {
    slug: "electrical-contractor-quoting-software",
    keyword: "electrical contractor quoting software",
    group: "quoting",
    nav: "Contractor quoting",
    title: "Electrical Contractor Quoting Software for Small Crews",
    description: "Electrical contractor quoting software that keeps estimators, the office and the field on the same prices. Assemblies, roles, reports and invoicing.",
    h1: "Electrical Contractor Quoting Software for More Than One Estimator",
    sub: "One price book, shared assemblies and a quote flow the whole crew can follow. Keep proposals consistent as the business grows beyond one truck.",
    job: "electrical",
    pains: [P.team, P.inconsistent, P.receivables],
    features: [F.assemblies, F.priceBook, F.reports, F.ar],
    headings: { pains: "Where growing electrical shops lose consistency", features: "One quoting standard for the whole shop", faqs: "Contractor plan questions" },
    example: {
      title: "A 200A service upgrade, built once and reused",
      intro: "Panel, eight hours, permit and an EV-ready breaker. The phase structure and labor stay consistent from job to job.",
      lines: [["200A panel upgrade", 1, "ea", 2200], ["Licensed electrician", 8, "hr", 110], ["Permit & inspection", 1, "lump", 275], ["50A double-pole breaker", 1, "ea", 56]],
      note: "Starter prices, editable in your price book. The permit keeps its own line so customers can see it.",
    },
    guide: {
      title: "Standardize electrical quoting across the crew",
      body: [
        "Start with the price book. If two estimators use different wire costs, different labor rates and different markups, their quotes cannot be compared. Put the numbers you actually use in one place, then make it the source for every new job.",
        "Save the jobs you repeat. Panel upgrades, service changes, EV chargers, lighting circuits and dedicated appliance circuits are assemblies. Each one carries the materials and hours behind it. An estimator changes the quantities for the site instead of rebuilding the job from memory.",
        "Decide who can do what. Estimators build and send quotes; admins manage the team, business settings and price book. A viewer can read without changing prices. Quoteasily has roles for owners, admins, estimators and viewers, with up to five people on Team.",
        "Review the numbers. See open pipeline, accepted value, win rate and results by estimator. Then follow the money: invoices, aging and statements show what has been billed and what is still owed. For pricing methodology, read [electrical estimating software](/electrical-estimating-software).",
      ],
    },
    faqs: [
      { q: "How many people can use it?", a: "Pro is for one person. Team covers up to five people with roles. Every extra person uses their own login." },
      { q: "Can estimators and the office share the price book?", a: "Yes. The business one price book and library are shared by everyone on the team. Role permissions control who can edit prices, quotes and settings." },
      { q: "Can I see who quoted what?", a: "Yes. Quotes record who created them, and the Reports page shows sent, won and value by person on the Team plan." },
      { q: "Does it help with collections?", a: "Yes. Record payments against invoices, then use Receivables for aging by customer, statements and CSV export. Finance charges can be shown on statements." },
      { q: "Is there a free way to try it with a crew?", a: "The free plan is one person. You can evaluate the quoting workflow for free, then move to Team when you are ready to invite the crew." },
    ],
  },
 
];
