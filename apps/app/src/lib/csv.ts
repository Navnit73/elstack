/** One CSV cell: quoted when needed, with spreadsheet formula injection neutralized (=, +, -, @ at the start). */
export const csvCell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const toCsv = (header: string[], rows: unknown[][]) => [header.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\n");

export const csvResponse = (body: string, filename: string) =>
  new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "private, no-store" } });
