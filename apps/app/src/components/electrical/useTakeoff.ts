"use client";
import { useCallback, useMemo, useState } from "react";
import { newId } from "@/components/quote/types";
import { roundMinor } from "@/lib/money";
import type { TakeoffCatalogItem } from "@/lib/electrical/catalog";
import { calculateTakeoff, starterTakeoffRows, type TakeoffRow } from "@/lib/electrical/takeoff";
import { takeoffToSections } from "@/lib/electrical/toQuote";

const EMPTY_ROW = (): TakeoffRow => ({
  id: newId(), label: "New circuit", deviceType: "receptacle", quantity: 8, method: "nm", wireSize: 12, amps: 20, branchFeet: 35, homeRunFeet: 40,
});

/** Shared state and calculations for the takeoff window. */
export function useTakeoff(catalog: TakeoffCatalogItem[]) {
  // Stable ids for the initial rows: they render on the server and hydrate on the client, so a
  // random id here would make the label/input associations differ. New rows use real random ids.
  const [rows, setRows] = useState<TakeoffRow[]>(() => {
    let n = 0;
    return starterTakeoffRows(() => `circuit-${++n}`);
  });
  const [wastePct, setWastePct] = useState(10);
  const bySku = useMemo(() => new Map(catalog.map((c) => [c.sku, c])), [catalog]);
  const result = useMemo(() => calculateTakeoff({ rows, wastePct }), [rows, wastePct]);

  const priced = useMemo(() => result.lines.flatMap((l) => {
    const item = bySku.get(l.sku);
    return item ? [{ ...l, item }] : [];
  }), [result, bySku]);
  const subtotal = priced.reduce((n, l) => n + roundMinor(l.quantity * l.item.unitPrice), 0);
  const cost = priced.reduce((n, l) => n + roundMinor(l.quantity * l.item.unitCost), 0);
  const labor = priced.filter((l) => l.category === "Labor").reduce((n, l) => n + roundMinor(l.quantity * l.item.unitPrice), 0);

  const patchRow = useCallback((id: string, p: Partial<TakeoffRow>) => setRows((cur) => cur.map((r) => (r.id === id ? { ...r, ...p } : r))), []);
  const addRow = () => setRows((cur) => [...cur, EMPTY_ROW()]);
  const removeRow = (id: string) => setRows((cur) => (cur.length > 1 ? cur.filter((r) => r.id !== id) : cur));
  const buildSections = useCallback(() => takeoffToSections(result, catalog, newId), [result, catalog]);

  return {
    catalog, rows, setRows, wastePct, setWastePct, result, priced, subtotal, cost, labor, material: subtotal - labor,
    patchRow, addRow, removeRow, buildSections,
  };
}

export type TakeoffState = ReturnType<typeof useTakeoff>;
