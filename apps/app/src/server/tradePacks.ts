// Starter data per trade. Prices are illustrative US averages in dollars; converted to cents on load.
// Users edit everything after onboarding.
import type { Trade, Unit } from "@/lib/constants";
import { ELECTRICAL_CATALOG } from "@/lib/electrical/catalog";

type Item = [name: string, unit: Unit, cost: number, price: number, category: string, taxable?: boolean];
type AssemblyDef = { name: string; variables?: { key: string; label: string; defaultValue: number }[]; items: [desc: string, qtyFormula: string, unit: Unit, cost: number, price: number, taxable?: boolean][] };

const material = (description: string): [string, Unit, number, number, boolean] => {
  const m = ELECTRICAL_CATALOG.find((x) => x.description === description);
  if (!m) throw new Error(`Unknown electrical material: ${description}`);
  return [m.description, m.unit, m.unitCost / 100, m.unitPrice / 100, m.taxable];
};
const wireAssembly = (description: string, qtyFormula: string): [string, string, Unit, number, number, boolean] => {
  const [desc, unit, cost, price, taxable] = material(description);
  return [desc, qtyFormula, unit, cost, price, taxable];
};
type Pack = { label: string; depositBps: number; items: Item[]; assemblies: AssemblyDef[]; template: { name: string; sections: { title: string; items: string[] }[]; terms: string } };

const STD_TERMS =
  "Price valid for 30 days. Deposit due on acceptance; balance due on completion. Any work outside this scope will be quoted separately before it starts. Customer to provide clear access to the work area.";

export const TRADE_PACKS: Record<Trade, Pack> = {
  general: {
    label: "General contractor", depositBps: 2500,
    items: [
      ["Project management", "hr", 45, 85, "Labor", false], ["General labor", "hr", 30, 65, "Labor", false], ["Skilled carpenter", "hr", 40, 85, "Labor", false],
      ["Demolition & haul-away", "lump", 400, 750, "Site"], ["Dumpster rental (20 yd)", "ea", 450, 650, "Site"], ["Permit & inspection fees", "lump", 300, 400, "Fees", false],
      ["Drywall hang & finish", "sqft", 1.2, 3.5, "Interior"], ["Interior door, prehung", "ea", 180, 420, "Interior"], ["Site cleanup", "lump", 120, 250, "Site"],
    ],
    assemblies: [{ name: "Demo + haul", items: [["Demolition labor", "8", "hr", 30, 65, false], ["Dumpster rental (20 yd)", "1", "ea", 450, 650], ["Site cleanup", "1", "lump", 120, 250]] }],
    template: { name: "General renovation", sections: [{ title: "Preparation", items: ["Permit & inspection fees", "Demolition & haul-away"] }, { title: "Construction", items: ["Skilled carpenter", "Drywall hang & finish"] }, { title: "Closeout", items: ["Site cleanup"] }], terms: STD_TERMS },
  },
  remodel: {
    label: "Kitchen & bath remodel", depositBps: 2500,
    items: [
      ["Kitchen demo", "lump", 600, 1200, "Demo"], ["Shaker cabinets", "lf", 180, 320, "Cabinets"], ["Cabinet install", "lf", 25, 60, "Labor", false],
      ["Quartz countertop", "sqft", 45, 85, "Countertops"], ["Tile backsplash", "sqft", 8, 22, "Tile"], ["Bathroom vanity, 36\"", "ea", 450, 850, "Bath"],
      ["Tile shower surround", "sqft", 12, 32, "Tile"], ["Plumbing rough-in", "lump", 900, 1800, "Trades"], ["Electrical rough-in", "lump", 800, 1600, "Trades"],
    ],
    assemblies: [{ name: "Typical cabinet run", variables: [{ key: "length", label: "Run length (ft)", defaultValue: 12 }], items: [["Shaker cabinets", "length", "lf", 180, 320], ["Cabinet install", "length", "lf", 25, 60, false], ["Quartz countertop", "length*2.1", "sqft", 45, 85]] }],
    template: { name: "Kitchen remodel", sections: [{ title: "Demolition", items: ["Kitchen demo"] }, { title: "Cabinets & tops", items: ["Shaker cabinets", "Cabinet install", "Quartz countertop"] }, { title: "Finishes", items: ["Tile backsplash"] }, { title: "Trades", items: ["Plumbing rough-in", "Electrical rough-in"] }], terms: STD_TERMS },
  },
  electrical: {
    label: "Electrical", depositBps: 0,
    items: [
      // Every starter material is also the takeoff catalog; edit prices here and the takeoff follows.
      ...ELECTRICAL_CATALOG.map((m) => [m.description, m.unit, m.unitCost / 100, m.unitPrice / 100, m.category, m.taxable] as Item),
      // Installed services and fees. The takeoff window builds materials and labor point by point.
      ["200A panel upgrade", "ea", 950, 2200, "Service"],
      ["Level 2 EV charger install", "ea", 450, 1100, "Service"],
      ["Apprentice", "hr", 22, 60, "Labor", false],
      ["Permit & inspection", "lump", 150, 275, "Fees", false],
    ],
    assemblies: [
      { name: "Panel upgrade", items: [["200A panel upgrade", "1", "ea", 950, 2200], ["Licensed electrician", "8", "hr", 45, 110, false], ["Permit & inspection", "1", "lump", 150, 275, false]] },
      {
        name: "20A receptacle circuit",
        variables: [{ key: "count", label: "Receptacles", defaultValue: 8 }, { key: "branch", label: "Average branch (ft)", defaultValue: 35 }, { key: "homeRun", label: "Home run (ft)", defaultValue: 40 }],
        items: [
          wireAssembly("Duplex receptacle, 15A", "count"), wireAssembly("Device box, 1-gang", "count"), wireAssembly("Device plate, 1-gang", "count"),
          wireAssembly("12/2 NM-B cable", "count*branch + homeRun"), wireAssembly("Cable staple", "(count*branch + homeRun)/3"), wireAssembly("Wire connector, small", "count*3"),
          wireAssembly("20A single-pole breaker", "1"), wireAssembly("Licensed electrician", "count*0.75 + homeRun/50"),
        ],
      },
      {
        name: "15A lighting circuit",
        variables: [{ key: "count", label: "Lights", defaultValue: 6 }, { key: "branch", label: "Average branch (ft)", defaultValue: 30 }, { key: "homeRun", label: "Home run (ft)", defaultValue: 45 }],
        items: [
          wireAssembly("6 in. recessed LED light", "count"), wireAssembly("Device box, 1-gang", "count"), wireAssembly("14/2 NM-B cable", "count*branch + homeRun"),
          wireAssembly("Cable staple", "(count*branch + homeRun)/3"), wireAssembly("Wire connector, small", "count*3"), wireAssembly("15A single-pole breaker", "1"),
          wireAssembly("Licensed electrician", "count*0.6 + homeRun/50"),
        ],
      },
      {
        name: "Dedicated 30A circuit",
        variables: [{ key: "homeRun", label: "Home run (ft)", defaultValue: 50 }],
        items: [
          wireAssembly("10/2 NM-B cable", "homeRun"), wireAssembly("30A double-pole breaker", "1"), wireAssembly("Cable connector, 1/2 in.", "2"),
          wireAssembly("Cable staple", "homeRun/3"), wireAssembly("Wire connector, small", "2"), wireAssembly("Licensed electrician", "1.5 + homeRun/50"),
        ],
      },
      {
        name: "EV charger circuit",
        variables: [{ key: "homeRun", label: "Home run (ft)", defaultValue: 55 }],
        items: [
          wireAssembly("6/2 NM-B cable", "homeRun"), wireAssembly("50A double-pole breaker", "1"), wireAssembly("Cable connector, 1/2 in.", "2"),
          wireAssembly("Cable staple", "homeRun/3"), ["Level 2 EV charger install", "1", "ea", 450, 1100, true], wireAssembly("Licensed electrician", "4"), ["Permit & inspection", "1", "lump", 150, 275, false],
        ],
      },
    ],
    template: { name: "Service upgrade", sections: [{ title: "Service", items: ["200A panel upgrade", "Licensed electrician"] }, { title: "Permits", items: ["Permit & inspection"] }], terms: STD_TERMS },
  },
  plumbing: {
    label: "Plumbing", depositBps: 0,
    items: [
      ["Licensed plumber", "hr", 45, 115, "Labor", false], ["Service call", "ea", 30, 95, "Labor", false], ["50 gal gas water heater", "ea", 700, 1450, "Water heaters"],
      ["Tankless water heater", "ea", 1400, 3200, "Water heaters"], ["Toilet replace", "ea", 220, 480, "Fixtures"], ["Kitchen faucet install", "ea", 120, 320, "Fixtures"],
      ["PEX repipe", "lf", 2.5, 9, "Pipe"], ["Drain cleaning", "ea", 20, 225, "Drains"], ["Haul-away old unit", "ea", 20, 85, "Fees", false],
    ],
    assemblies: [{ name: "Water heater swap", items: [["50 gal gas water heater", "1", "ea", 700, 1450], ["Licensed plumber", "4", "hr", 45, 115, false], ["Haul-away old unit", "1", "ea", 20, 85, false]] }],
    template: { name: "Water heater replacement", sections: [{ title: "Equipment", items: ["50 gal gas water heater"] }, { title: "Labor", items: ["Licensed plumber", "Haul-away old unit"] }], terms: STD_TERMS },
  },
  hvac: {
    label: "HVAC", depositBps: 3000,
    items: [
      ["HVAC technician", "hr", 45, 120, "Labor", false], ["3 ton AC condenser, 16 SEER", "ea", 2400, 4800, "Equipment"], ["Gas furnace, 80k BTU", "ea", 1600, 3400, "Equipment"],
      ["18k BTU mini-split", "ea", 1300, 2900, "Equipment"], ["Line set & disconnect", "ea", 180, 420, "Materials"], ["Ductwork", "lf", 12, 35, "Ducts"],
      ["Smart thermostat", "ea", 150, 350, "Controls"], ["Maintenance plan (1 yr)", "ea", 60, 189, "Plans", false], ["Equipment removal", "ea", 50, 150, "Fees", false],
    ],
    assemblies: [{ name: "Mini-split install", items: [["18k BTU mini-split", "1", "ea", 1300, 2900], ["Line set & disconnect", "1", "ea", 180, 420], ["HVAC technician", "8", "hr", 45, 120, false]] }],
    template: { name: "System replacement", sections: [{ title: "Equipment", items: ["3 ton AC condenser, 16 SEER", "Gas furnace, 80k BTU", "Smart thermostat"] }, { title: "Install", items: ["HVAC technician", "Equipment removal"] }], terms: STD_TERMS },
  },
  roofing: {
    label: "Roofing", depositBps: 4000,
    items: [
      ["Architectural shingles", "sqft", 1.4, 3.2, "Materials"], ["Synthetic underlayment", "sqft", 0.25, 0.6, "Materials"], ["Tear-off & disposal", "sqft", 0.6, 1.5, "Labor"],
      ["Roofing labor", "sqft", 1, 2.4, "Labor", false], ["Ridge vent", "lf", 3, 9, "Ventilation"], ["Drip edge", "lf", 1.2, 3.5, "Flashing"],
      ["Pipe boot", "ea", 12, 65, "Flashing"], ["Decking replacement (4x8)", "ea", 35, 95, "Repairs"], ["Dumpster", "ea", 450, 650, "Fees"],
    ],
    assemblies: [{ name: "Re-roof per area", variables: [{ key: "area", label: "Roof area (sqft)", defaultValue: 2000 }, { key: "pitch", label: "Pitch factor", defaultValue: 1.12 }], items: [["Tear-off & disposal", "area*pitch", "sqft", 0.6, 1.5], ["Synthetic underlayment", "area*pitch*1.1", "sqft", 0.25, 0.6], ["Architectural shingles", "area*pitch*1.1", "sqft", 1.4, 3.2], ["Roofing labor", "area*pitch", "sqft", 1, 2.4, false]] }],
    template: { name: "Asphalt re-roof", sections: [{ title: "Tear-off", items: ["Tear-off & disposal", "Dumpster"] }, { title: "New roof", items: ["Synthetic underlayment", "Architectural shingles", "Ridge vent", "Drip edge", "Roofing labor"] }], terms: STD_TERMS },
  },
  painting: {
    label: "Painting", depositBps: 2500,
    items: [
      ["Interior walls, 2 coats", "sqft", 0.6, 2.1, "Interior"], ["Ceilings", "sqft", 0.5, 1.6, "Interior"], ["Trim & baseboards", "lf", 0.8, 3.5, "Interior"],
      ["Interior door", "ea", 15, 85, "Interior"], ["Exterior siding", "sqft", 0.8, 2.6, "Exterior"], ["Premium paint", "ea", 38, 65, "Materials"],
      ["Drywall patching", "hr", 30, 65, "Prep", false], ["Pressure washing", "sqft", 0.08, 0.3, "Exterior"], ["Painter labor", "hr", 28, 60, "Labor", false],
    ],
    assemblies: [{ name: "Room repaint", variables: [{ key: "length", label: "Length (ft)", defaultValue: 12 }, { key: "width", label: "Width (ft)", defaultValue: 12 }, { key: "height", label: "Height (ft)", defaultValue: 8 }], items: [["Interior walls, 2 coats", "2*(length+width)*height", "sqft", 0.6, 2.1], ["Ceilings", "length*width", "sqft", 0.5, 1.6], ["Trim & baseboards", "2*(length+width)", "lf", 0.8, 3.5]] }],
    template: { name: "Interior repaint", sections: [{ title: "Prep", items: ["Drywall patching"] }, { title: "Painting", items: ["Interior walls, 2 coats", "Ceilings", "Trim & baseboards"] }], terms: STD_TERMS },
  },
  landscaping: {
    label: "Landscaping", depositBps: 3000,
    items: [
      ["Paver patio", "sqft", 7, 18, "Hardscape"], ["Base gravel", "sqyd", 25, 58, "Hardscape"], ["Retaining wall block", "sqft", 14, 38, "Hardscape"],
      ["Sod install", "sqft", 0.45, 1.4, "Softscape"], ["Mulch", "sqyd", 28, 65, "Softscape"], ["Shrub, 5 gal", "ea", 18, 48, "Plants"],
      ["Crew labor", "hr", 28, 62, "Labor", false], ["Irrigation zone", "ea", 280, 650, "Irrigation"], ["Weekly maintenance visit", "ea", 25, 55, "Maintenance", false],
    ],
    assemblies: [{ name: "Paver patio", variables: [{ key: "length", label: "Length (ft)", defaultValue: 16 }, { key: "width", label: "Width (ft)", defaultValue: 20 }], items: [["Paver patio", "length*width", "sqft", 7, 18], ["Base gravel", "length*width/9*0.5", "sqyd", 25, 58], ["Crew labor", "length*width/20", "hr", 28, 62, false]] }],
    template: { name: "Backyard patio", sections: [{ title: "Hardscape", items: ["Base gravel", "Paver patio"] }, { title: "Planting", items: ["Shrub, 5 gal", "Mulch"] }], terms: STD_TERMS },
  },
  concrete: {
    label: "Concrete", depositBps: 4000,
    items: [
      ["4\" concrete slab", "sqft", 5, 9.25, "Flatwork"], ["Rebar & mesh", "sqft", 0.5, 1.1, "Reinforcement"], ["Demo & haul-off", "sqft", 1.2, 2.4, "Demo"],
      ["Stamped finish upgrade", "sqft", 3, 8, "Finishes"], ["Broom finish & sealing", "lump", 150, 380, "Finishes"], ["Gravel base", "sqyd", 22, 48, "Base"],
      ["Pump truck", "day", 600, 950, "Equipment"], ["Concrete finisher", "hr", 32, 70, "Labor", false], ["Saw-cut control joints", "lf", 0.8, 2.5, "Finishes"],
    ],
    assemblies: [{ name: "Driveway slab", variables: [{ key: "length", label: "Length (ft)", defaultValue: 40 }, { key: "width", label: "Width (ft)", defaultValue: 16 }], items: [["Demo & haul-off", "length*width", "sqft", 1.2, 2.4], ["4\" concrete slab", "length*width", "sqft", 5, 9.25], ["Rebar & mesh", "length*width", "sqft", 0.5, 1.1]] }],
    template: { name: "Driveway replacement", sections: [{ title: "Demo", items: ["Demo & haul-off"] }, { title: "Pour", items: ["Gravel base", "Rebar & mesh", "4\" concrete slab", "Broom finish & sealing"] }], terms: STD_TERMS },
  },
  flooring: {
    label: "Flooring", depositBps: 4000,
    items: [
      ["Luxury vinyl plank", "sqft", 2.5, 5.5, "Materials"], ["Engineered hardwood", "sqft", 5, 9.5, "Materials"], ["Porcelain tile", "sqft", 3, 7, "Materials"],
      ["Flooring install labor", "sqft", 1.5, 3.5, "Labor", false], ["Tile install labor", "sqft", 4, 9, "Labor", false], ["Floor removal & disposal", "sqft", 0.8, 2, "Prep"],
      ["Self-leveling underlayment", "sqft", 1, 2.5, "Prep"], ["Baseboard install", "lf", 1.5, 4.5, "Trim"], ["Transition strip", "ea", 12, 45, "Trim"],
    ],
    assemblies: [{ name: "LVP per room", variables: [{ key: "length", label: "Length (ft)", defaultValue: 14 }, { key: "width", label: "Width (ft)", defaultValue: 12 }], items: [["Floor removal & disposal", "length*width", "sqft", 0.8, 2], ["Luxury vinyl plank", "length*width*1.1", "sqft", 2.5, 5.5], ["Flooring install labor", "length*width", "sqft", 1.5, 3.5, false], ["Baseboard install", "2*(length+width)", "lf", 1.5, 4.5]] }],
    template: { name: "LVP flooring", sections: [{ title: "Prep", items: ["Floor removal & disposal", "Self-leveling underlayment"] }, { title: "Install", items: ["Luxury vinyl plank", "Flooring install labor", "Baseboard install"] }], terms: STD_TERMS },
  },
};

export const cents = (dollars: number) => Math.round(dollars * 100);
