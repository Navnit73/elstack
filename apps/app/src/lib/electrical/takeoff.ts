// Electrical takeoff: turn device/circuit counts into cable, conduit, boxes, plates, breakers,
// fittings and labor. Pure and deterministic, so the builder, standalone takeoff and tests agree.
import type { Unit } from "@/lib/constants";
import { TAKEOFF_CATALOG, TAKEOFF_CATEGORIES, type TakeoffCategory } from "./catalog";

export const WIRING_METHODS = ["nm", "mc", "emt", "pvc"] as const;
export type WiringMethod = (typeof WIRING_METHODS)[number];
export const WIRE_SIZES = [14, 12, 10, 8, 6] as const;
export type WireSize = (typeof WIRE_SIZES)[number];
export const DEVICE_TYPES = ["receptacle", "gfci", "switch", "light", "dedicated"] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];
export const BREAKER_AMPS = [15, 20, 30, 40, 50] as const;
export type BreakerAmps = (typeof BREAKER_AMPS)[number];

export const METHOD_LABEL: Record<WiringMethod, string> = {
  nm: "NM cable",
  mc: "MC cable",
  emt: "EMT conduit",
  pvc: "PVC conduit",
};
export const DEVICE_LABEL: Record<DeviceType, string> = {
  receptacle: "Receptacles",
  gfci: "GFCI receptacles",
  switch: "Switches",
  light: "Recessed lights",
  dedicated: "Dedicated circuit",
};

export type TakeoffRow = {
  id: string;
  label: string;
  deviceType: DeviceType;
  quantity: number;
  method: WiringMethod;
  wireSize: WireSize;
  amps: BreakerAmps;
  /** Average branch length per device (ft). One row is one circuit/home run. */
  branchFeet: number;
  homeRunFeet: number;
};

export type TakeoffInput = { rows: TakeoffRow[]; wastePct?: number };

export type TakeoffLine = {
  sku: string;
  description: string;
  quantity: number;
  unit: Unit;
  category: TakeoffCategory;
};

export type TakeoffRowSummary = {
  id: string;
  label: string;
  wireFeet: number;
  conduitFeet: number;
  laborHours: number;
  breaker: string;
};

export type TakeoffResult = {
  lines: TakeoffLine[];
  rows: TakeoffRowSummary[];
  totalDevices: number;
  totalCircuits: number;
  totalLaborHours: number;
  totalWireFeet: number;
  totalConduitFeet: number;
};

const WIRE_SKU: Record<WiringMethod, Record<WireSize, string>> = {
  nm: { 14: "EL-WIRE-NM-14", 12: "EL-WIRE-NM-12", 10: "EL-WIRE-NM-10", 8: "EL-WIRE-NM-8", 6: "EL-WIRE-NM-6" },
  mc: { 14: "EL-WIRE-MC-14", 12: "EL-WIRE-MC-12", 10: "EL-WIRE-MC-10", 8: "EL-WIRE-MC-8", 6: "EL-WIRE-MC-6" },
  emt: { 14: "EL-WIRE-THHN-14", 12: "EL-WIRE-THHN-12", 10: "EL-WIRE-THHN-10", 8: "EL-WIRE-THHN-8", 6: "EL-WIRE-THHN-6" },
  pvc: { 14: "EL-WIRE-THHN-14", 12: "EL-WIRE-THHN-12", 10: "EL-WIRE-THHN-10", 8: "EL-WIRE-THHN-8", 6: "EL-WIRE-THHN-6" },
};

// 14/12 AWG: 1/2 in., 10/8 AWG: 3/4 in., 6 AWG: 1 in.
const RACEWAY_SIZE: Record<WireSize, "05" | "07" | "10"> = { 14: "05", 12: "05", 10: "07", 8: "07", 6: "10" };
const CONDUIT_SKU: Record<"emt" | "pvc", Record<"05" | "07" | "10", string>> = {
  emt: { "05": "EL-COND-EMT-05", "07": "EL-COND-EMT-07", "10": "EL-COND-EMT-10" },
  pvc: { "05": "EL-COND-PVC-05", "07": "EL-COND-PVC-07", "10": "EL-COND-PVC-10" },
};
const FITTING_SKU = {
  emt: {
    "05": { coupling: "EL-FIT-EMT-COUP-05", connector: "EL-FIT-EMT-CONN-05", strap: "EL-FIT-EMT-STRAP-05" },
    "07": { coupling: "EL-FIT-EMT-COUP-07", connector: "EL-FIT-EMT-CONN-07", strap: "EL-FIT-EMT-STRAP-07" },
    "10": { coupling: "EL-FIT-EMT-COUP-10", connector: "EL-FIT-EMT-CONN-10", strap: "EL-FIT-EMT-STRAP-10" },
  },
  pvc: {
    "05": { coupling: "EL-FIT-PVC-COUP-05", connector: "EL-FIT-PVC-CONN-05", strap: "EL-FIT-PVC-STRAP-05" },
    "07": { coupling: "EL-FIT-PVC-COUP-07", connector: "EL-FIT-PVC-CONN-07", strap: "EL-FIT-PVC-STRAP-07" },
    "10": { coupling: "EL-FIT-PVC-COUP-10", connector: "EL-FIT-PVC-CONN-10", strap: "EL-FIT-PVC-STRAP-10" },
  },
} as const;

const BREAKER_SKU: Record<BreakerAmps, string> = {
  15: "EL-BRK-15",
  20: "EL-BRK-20",
  30: "EL-BRK-30",
  40: "EL-BRK-40",
  50: "EL-BRK-50",
};

// Device material and rough-in labor per point. Labor excludes pulling, added below.
const DEVICE = {
  receptacle: { sku: "EL-DEV-DUPLEX", hours: 0.75, box: true, plate: true },
  gfci: { sku: "EL-DEV-GFCI", hours: 0.85, box: true, plate: true },
  switch: { sku: "EL-DEV-SWITCH", hours: 0.5, box: true, plate: true },
  light: { sku: "EL-DEV-LIGHT", hours: 0.6, box: true, plate: false },
  dedicated: { sku: null, hours: 1.5, box: false, plate: false },
} as const satisfies Record<DeviceType, { sku: string | null; hours: number; box: boolean; plate: boolean }>;

const round2 = (n: number) => Math.round(n * 100) / 100;
const count = (n: number) => Math.max(0, Math.round(Number.isFinite(n) ? n : 0));
const feet = (n: number) => Math.max(0, Number.isFinite(n) ? n : 0);
const whole = (n: number) => Math.ceil(n - 1e-9);

/** Calculate materials for a set of circuits. One row is one home run and one breaker. */
export function calculateTakeoff(input: TakeoffInput): TakeoffResult {
  const waste = Math.min(50, Math.max(0, input.wastePct ?? 10)) / 100;
  const quantities = new Map<string, number>();
  const add = (sku: string, quantity: number) => {
    if (quantity <= 0) return;
    quantities.set(sku, (quantities.get(sku) ?? 0) + quantity);
  };

  const rows: TakeoffRowSummary[] = [];
  let totalDevices = 0, totalLaborHours = 0, totalWireFeet = 0, totalConduitFeet = 0;

  for (const row of input.rows) {
    const points = count(row.quantity); // each point: device, switch, fixture or one dedicated circuit
    // A row is one circuit. Dedicated circuits are kept to one per row so a row's breaker and
    // home run always match its quantity.
    if (row.deviceType === "dedicated" && points > 1) {
      throw new Error("A dedicated circuit row is one circuit. Add another row for another circuit.");
    }
    if (points === 0) {
      rows.push({ id: row.id, label: row.label, wireFeet: 0, conduitFeet: 0, laborHours: 0, breaker: row.amps >= 30 ? `${row.amps}A double-pole` : `${row.amps}A single-pole` });
      continue;
    }
    const branch = feet(row.branchFeet) * points;
    const homeRun = feet(row.homeRunFeet);
    const run = branch + homeRun;
    const withWaste = run > 0 ? whole(run * (1 + waste) * 100) / 100 : 0;
    const device = DEVICE[row.deviceType];

    // Devices, boxes, wall plates and connectors.
    if (device.sku) add(device.sku, points);
    if (device.box) {
      add("EL-BOX-1G", points);
      add("EL-DEV-WIRENUT", points * 3);
    } else if (row.deviceType === "dedicated") {
      add("EL-DEV-WIRENUT", 2);
    }
    if (device.plate) add("EL-PLATE-1G", points);

    // Overcurrent protection: one breaker per home run.
    add(BREAKER_SKU[row.amps], 1);

    // Wire/cable, conduit and fittings.
    let conduit = 0;
    if (withWaste > 0) {
      if (row.method === "nm" || row.method === "mc") {
        add(WIRE_SKU[row.method][row.wireSize], withWaste);
        add("EL-FIT-CABLE-STAPLE", whole(withWaste / 3));
        if (row.method === "mc") add("EL-FIT-CABLE-CONN", 2);
      } else {
        const size = RACEWAY_SIZE[row.wireSize];
        const fit = FITTING_SKU[row.method][size];
        conduit = withWaste;
        // Three current-carrying/ground conductors for a normal single-phase branch circuit.
        add(WIRE_SKU[row.method][row.wireSize], whole(withWaste * 3));
        add(CONDUIT_SKU[row.method][size], withWaste);
        add(fit.coupling, whole(withWaste / 10));
        add(fit.connector, 2);
        add(fit.strap, whole(withWaste / 3));
      }
    }

    // Labor: device trim-out plus pulling. Conduit runs take longer to bend and fish.
    const pullFactor = row.method === "emt" || row.method === "pvc" ? 1.35 : 1;
    const hours = round2(device.hours * points + (run / 50) * pullFactor);
    add("EL-LABOR-ELEC", hours);

    totalDevices += points;
    totalLaborHours += hours;
    totalWireFeet += withWaste;
    totalConduitFeet += conduit;
    rows.push({
      id: row.id, label: row.label, wireFeet: round2(withWaste), conduitFeet: round2(conduit), laborHours: hours,
      breaker: row.amps >= 30 ? `${row.amps}A double-pole` : `${row.amps}A single-pole`,
    });
  }

  const order = new Map(TAKEOFF_CATEGORIES.map((c, i) => [c, i]));
  const lines: TakeoffLine[] = [...quantities.entries()]
    .map(([sku, quantity]) => {
      const item = TAKEOFF_CATALOG.get(sku);
      if (!item) throw new Error(`Unknown takeoff material ${sku}`);
      return { sku, description: item.description, quantity: round2(quantity), unit: item.unit, category: item.category };
    })
    .sort((a, b) => (order.get(a.category) ?? 99) - (order.get(b.category) ?? 99) || a.sku.localeCompare(b.sku));

  return {
    lines,
    rows,
    totalDevices,
    totalCircuits: input.rows.filter((r) => count(r.quantity) > 0).length,
    totalLaborHours: round2(totalLaborHours),
    totalWireFeet: round2(totalWireFeet),
    totalConduitFeet: round2(totalConduitFeet),
  };
}

/** The default takeoff shown on first open: one receptacle and one switch/living room circuit. */
export const starterTakeoffRows = (id: () => string): TakeoffRow[] => [
  { id: id(), label: "General receptacles", deviceType: "receptacle", quantity: 12, method: "nm", wireSize: 12, amps: 20, branchFeet: 35, homeRunFeet: 40 },
  { id: id(), label: "Recessed lighting", deviceType: "light", quantity: 8, method: "nm", wireSize: 14, amps: 15, branchFeet: 30, homeRunFeet: 45 },
];
