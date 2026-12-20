export const SITE = {
  name: "Quoteasily",
  url: "https://quoteasily.com",
  appUrl: "https://app.quoteasily.com",
  signupUrl: "https://app.quoteasily.com/signup",
  loginUrl: "https://app.quoteasily.com/login",
};

// Line items shown in the hero mockup, per electrical job: [item, qty, unit, unit price]
export type LineItem = [string, number, string, number];
export type Job = { client: string; title: string; items: LineItem[] };

export const JOBS = {
  electrical: {
    client: "Hartley Residence",
    title: "Panel upgrade, 200A",
    items: [
      ["200A panel upgrade", 1, "ea", 2200],
      ["Licensed electrician", 8, "hr", 110],
      ["Permit & inspection", 1, "ea", 275],
      ["Meter socket & grounding", 1, "ea", 385],
    ],
  },
  electricalService: {
    client: "Nguyen Residence",
    title: "Diagnose and repair kitchen circuit",
    items: [
      ["Troubleshooting, first hour", 1, "hr", 145],
      ["20A single-pole breaker", 1, "ea", 17],
      ["Duplex receptacle, 15A", 2, "ea", 8.5],
      ["Licensed electrician, extra", 2, "hr", 110],
    ],
  },
  electricalEv: {
    client: "Patel Garage",
    title: "Level 2 EV charger install",
    items: [
      ["Level 2 EV charger install", 1, "ea", 1100],
      ["50A double-pole breaker", 1, "ea", 56],
      ["6/2 NM-B cable", 55, "ft", 9.4],
      ["Licensed electrician", 4, "hr", 110],
    ],
  },
  electricalRewrite: {
    client: "Brooks House",
    title: "Whole-house rewire",
    items: [
      ["Licensed electrician", 48, "hr", 110],
      ["12/2 NM-B cable", 1250, "ft", 1.55],
      ["Device box & plate sets", 36, "ea", 7.25],
      ["Permit & inspection", 1, "ea", 275],
    ],
  },
  electricalLighting: {
    client: "Calder Great Room",
    title: "Recessed lighting package",
    items: [
      ["6 in. recessed LED light", 12, "ea", 48],
      ["Licensed electrician", 9, "hr", 110],
      ["14/2 NM-B cable", 320, "ft", 1.15],
      ["Dimmer switch & plate", 2, "ea", 34],
    ],
  },
  electricalCommercial: {
    client: "Northgate Offices",
    title: "Suite 204 lighting and power",
    items: [
      ["Licensed electrician", 64, "hr", 110],
      ["3/4 in. EMT conduit", 480, "ft", 1.8],
      ["12 AWG THHN wire", 1440, "ft", 0.68],
      ["Panel schedule & permit", 1, "ea", 620],
    ],
  },
  electricalNewBuild: {
    client: "Lot 14, Ridgeview",
    title: "New build electrical rough-in",
    items: [
      ["Licensed electrician", 86, "hr", 110],
      ["14/2 NM-B cable", 2400, "ft", 1.15],
      ["Device box & plate sets", 68, "ea", 7.25],
      ["200A panel upgrade", 1, "ea", 2200],
    ],
  },
  electricalGenerator: {
    client: "Mercer Residence",
    title: "Generator transfer switch",
    items: [
      ["200A service-rated transfer switch", 1, "ea", 620],
      ["Licensed electrician", 10, "hr", 110],
      ["6/2 NM-B cable", 35, "ft", 9.4],
      ["Permit & inspection", 1, "ea", 275],
    ],
  },
  electricalMaintenance: {
    client: "Lakeside Dental",
    title: "Annual electrical maintenance",
    items: [
      ["Quarterly inspection visit", 4, "ea", 240],
      ["Thermal scan & report", 1, "ea", 350],
      ["Emergency callout cover", 1, "yr", 780],
      ["Panel torque & labelling", 1, "ea", 420],
    ],
  },
} satisfies Record<string, Job>;

export type JobKey = keyof typeof JOBS;
