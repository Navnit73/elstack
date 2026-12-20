import { Document, Page, Text, View, Image, StyleSheet } from "@react-pdf/renderer";
import { formatMoney } from "@/lib/money";
import { lineTotal, type Totals } from "@/lib/money/totals";

export type PdfLayout = "classic" | "modern" | "compact";
type Item = { description: string; qty: number; unit: string; unitPrice: number; optional?: boolean; selected?: boolean; notes?: string | null };
export type PdfData = {
  layout: PdfLayout;
  /** An invoice reuses the quote layout: "Invoice" title, due date, payments and balance instead of a signature block. */
  invoice?: { due?: string; quoteNumber?: string; payments: { date: string; method: string; amount: number }[]; amountPaid: number; balance: number; status: string };
  org: { name: string; logo?: string | null; brandColor: string; phone?: string | null; email?: string | null; website?: string | null; licenseNumber?: string | null; addressLine?: string; currency: string; locale: string; showBranding: boolean };
  quote: { number: string; title: string; issued: string; validUntil?: string; intro?: string | null; terms?: string | null; exclusions?: string | null; warranty?: string | null; customerNotes?: string | null; sections: { title: string; items: Item[] }[]; taxRateBps: number; discountLabel?: string; signature?: { name: string; at: string; image?: string | null } | null };
  customer?: { name: string; company?: string | null; email?: string | null; phone?: string | null; addressLine?: string } | null;
  jobAddressLine?: string;
  totals: Totals;
  options?: { name: string; sections: { title: string; items: Item[] }[]; totals: Totals }[];
};

const UNIT: Record<string, string> = { ea: "ea", hr: "hr", sqft: "sq ft", lf: "lin ft", sqyd: "sq yd", day: "day", lump: "lump sum" };

export function QuotePdf({ d }: { d: PdfData }) {
  const c = d.org.brandColor;
  const compact = d.layout === "compact";
  const fs = compact ? 8.5 : 9.5;
  const m = (n: number) => formatMoney(n, d.org.currency, d.org.locale);
  const s = StyleSheet.create({
    page: { padding: compact ? 28 : 40, fontSize: fs, fontFamily: "Helvetica", color: "#0f172a", lineHeight: 1.35 },
    muted: { color: "#64748b" },
    h1: { fontSize: compact ? 15 : 19, fontFamily: "Helvetica-Bold" },
    label: { fontSize: fs - 1.5, color: "#64748b", marginBottom: 2 },
    section: { marginTop: compact ? 10 : 16 },
    sectionTitle: { fontFamily: "Helvetica-Bold", fontSize: fs + 0.5, paddingBottom: 4, borderBottom: `1pt solid ${d.layout === "modern" ? c : "#e2e8f0"}`, color: d.layout === "modern" ? c : "#0f172a" },
    row: { flexDirection: "row", paddingVertical: compact ? 3 : 5, borderBottom: "0.5pt solid #e2e8f0" },
    desc: { flex: 1, paddingRight: 8 },
    qty: { width: 70, textAlign: "right" },
    price: { width: 70, textAlign: "right" },
    amount: { width: 76, textAlign: "right" },
    totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  });


  const lines = (secs: { title: string; items: Item[] }[]) => (
    <>
      {secs.map((sec, si) =>
          sec.items.length === 0 ? null : (
            <View key={si} style={s.section} wrap>
              <Text style={s.sectionTitle}>{sec.title}</Text>
              {sec.items.map((it, ii) => (
                <View key={ii} style={s.row} wrap={false}>
                  <View style={s.desc}>
                    <Text>
                      {it.description}
                      {it.optional ? <Text style={{ color: c }}>{it.selected ? "  (optional, selected)" : "  (optional)"}</Text> : null}
                    </Text>
                    {it.notes ? <Text style={[s.muted, { fontSize: fs - 1 }]}>{it.notes}</Text> : null}
                  </View>
                  <Text style={s.qty}>{`${Number(it.qty.toFixed(2))} ${UNIT[it.unit] ?? it.unit}`}</Text>
                  <Text style={s.price}>{m(it.unitPrice)}</Text>
                  <Text style={[s.amount, it.optional && !it.selected ? s.muted : {}]}>{m(lineTotal(it))}</Text>
                </View>
              ))}
            </View>
          ),
        )}
    </>
  );
  const totalsBlock = (t: Totals) => (
    <View style={{ flexDirection: "row", justifyContent: "flex-end", marginTop: 14 }} wrap={false}>
          <View style={{ width: 230 }}>
            <View style={s.totalRow}><Text style={s.muted}>Subtotal</Text><Text>{m(t.subtotal)}</Text></View>
            {t.discount > 0 ? <View style={s.totalRow}><Text style={s.muted}>Discount{d.quote.discountLabel ? ` (${d.quote.discountLabel})` : ""}</Text><Text>-{m(t.discount)}</Text></View> : null}
            {d.quote.taxRateBps > 0 ? <View style={s.totalRow}><Text style={s.muted}>Tax ({d.quote.taxRateBps / 100}%)</Text><Text>{m(t.tax)}</Text></View> : null}
            <View style={[s.totalRow, { borderTop: `1.5pt solid ${c}`, marginTop: 4, paddingTop: 6 }]}>
              <Text style={{ fontFamily: "Helvetica-Bold", fontSize: fs + 3 }}>Total</Text>
              <Text style={{ fontFamily: "Helvetica-Bold", fontSize: fs + 3 }}>{m(t.total)}</Text>
            </View>
            {!d.invoice && t.deposit > 0 ? <View style={s.totalRow}><Text style={s.muted}>Deposit due on acceptance</Text><Text>{m(t.deposit)}</Text></View> : null}
            {d.invoice ? (
              <>
                {d.invoice.payments.map((p, i) => <View key={i} style={s.totalRow}><Text style={s.muted}>{`Paid ${p.date} (${p.method})`}</Text><Text>-{m(p.amount)}</Text></View>)}
                <View style={[s.totalRow, { marginTop: 4 }]}><Text style={{ fontFamily: "Helvetica-Bold" }}>Balance due</Text><Text style={{ fontFamily: "Helvetica-Bold" }}>{m(d.invoice.balance)}</Text></View>
              </>
            ) : null}
            {t.optionalTotal > 0 ? <Text style={[s.muted, { marginTop: 4, fontSize: fs - 1 }]}>Optional items not included: {m(t.optionalTotal)}</Text> : null}
          </View>
        </View>
  );

  const header =
    d.layout === "modern" ? (
      <View style={{ backgroundColor: c, color: "#fff", margin: -40, marginBottom: 20, padding: 40, paddingBottom: 24, flexDirection: "row", justifyContent: "space-between" }}>
        <View>
          {d.org.logo ? <Image src={d.org.logo} style={{ height: 36, marginBottom: 8, objectFit: "contain" }} /> : null}
          <Text style={{ fontSize: 14, fontFamily: "Helvetica-Bold" }}>{d.org.name}</Text>
          <Text>{[d.org.phone, d.org.email].filter(Boolean).join("  ·  ")}</Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ fontSize: 20, fontFamily: "Helvetica-Bold", lineHeight: 1 }}>{d.invoice ? "INVOICE" : "QUOTE"}</Text>
          <Text style={{ marginTop: 6 }}>{d.quote.number}</Text>
        </View>
      </View>
    ) : (
      <View style={{ flexDirection: "row", justifyContent: "space-between", paddingBottom: compact ? 10 : 16, borderBottom: `2pt solid ${c}` }}>
        <View style={{ maxWidth: 280 }}>
          {d.org.logo ? <Image src={d.org.logo} style={{ height: compact ? 30 : 42, marginBottom: 6, objectFit: "contain", alignSelf: "flex-start" }} /> : null}
          <Text style={{ fontFamily: "Helvetica-Bold", fontSize: fs + 2 }}>{d.org.name}</Text>
          {d.org.addressLine ? <Text style={s.muted}>{d.org.addressLine}</Text> : null}
          <Text style={s.muted}>{[d.org.phone, d.org.email, d.org.website].filter(Boolean).join("  ·  ")}</Text>
          {d.org.licenseNumber ? <Text style={s.muted}>License #{d.org.licenseNumber}</Text> : null}
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={[s.h1, { color: c, lineHeight: 1 }]}>{d.invoice ? "Invoice" : "Quote"}</Text>
          <Text style={{ marginTop: 6 }}>{d.quote.number}</Text>
        </View>
      </View>
    );

  return (
    <Document title={`${d.quote.number} ${d.quote.title}`} author={d.org.name}>
      <Page size="LETTER" style={s.page}>
        {header}

        <View style={[s.section, { flexDirection: "row", gap: 16 }]}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>{d.invoice ? "Bill to" : "Prepared for"}</Text>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>{d.customer?.name ?? "—"}</Text>
            {d.customer?.company ? <Text>{d.customer.company}</Text> : null}
            {d.customer?.addressLine ? <Text style={s.muted}>{d.customer.addressLine}</Text> : null}
            {d.customer?.email || d.customer?.phone ? <Text style={s.muted}>{[d.customer?.email, d.customer?.phone].filter(Boolean).join("  ·  ")}</Text> : null}
          </View>
          {d.jobAddressLine ? (
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Job site</Text>
              <Text>{d.jobAddressLine}</Text>
            </View>
          ) : null}
          <View style={{ width: 130 }}>
            <Text style={s.label}>Issued</Text>
            <Text>{d.quote.issued}</Text>
            {d.invoice
              ? (d.invoice.due ? (<><Text style={[s.label, { marginTop: 4 }]}>Due</Text><Text>{d.invoice.due}</Text></>) : null)
              : d.quote.validUntil ? (<><Text style={[s.label, { marginTop: 4 }]}>Valid until</Text><Text>{d.quote.validUntil}</Text></>) : null}
            {d.invoice?.quoteNumber ? (<><Text style={[s.label, { marginTop: 4 }]}>For quote</Text><Text>{d.invoice.quoteNumber}</Text></>) : null}
          </View>
        </View>

        <View style={s.section}>
          <Text style={{ fontFamily: "Helvetica-Bold", fontSize: fs + 3 }}>{d.quote.title}</Text>
          {d.quote.intro ? <Text style={{ marginTop: 4 }}>{d.quote.intro}</Text> : null}
        </View>

        <View style={[s.row, { borderBottom: "1pt solid #0f172a", marginTop: compact ? 8 : 12 }]} fixed>
          <Text style={[s.desc, s.muted]}>Description</Text>
          <Text style={[s.qty, s.muted]}>Qty</Text>
          <Text style={[s.price, s.muted]}>Unit price</Text>
          <Text style={[s.amount, s.muted]}>Amount</Text>
        </View>

        {d.options ? (
          d.options.map((o, oi) => (
            <View key={oi} style={{ marginTop: oi ? 18 : 8 }}>
              <Text style={{ fontFamily: "Helvetica-Bold", fontSize: fs + 2, color: c }} minPresenceAhead={60}>{`Option ${oi + 1}: ${o.name}`}</Text>
              {lines(o.sections)}
              {totalsBlock(o.totals)}
            </View>
          ))
        ) : (
          <>
            {lines(d.quote.sections)}
            {totalsBlock(d.totals)}
          </>
        )}
        {d.options ? <Text style={[s.muted, { marginTop: 8 }]}>Choose one option. Accept it online or sign below with the option you chose.</Text> : null}

        {d.quote.customerNotes ? <View style={s.section} wrap={false}><Text style={s.label}>Notes</Text><Text>{d.quote.customerNotes}</Text></View> : null}
        {d.quote.terms ? <View style={s.section}><Text style={s.label}>Terms & conditions</Text><Text style={{ fontSize: fs - 0.5 }}>{d.quote.terms}</Text></View> : null}
        {d.quote.exclusions ? <View style={s.section}><Text style={s.label}>Not included</Text><Text style={{ fontSize: fs - 0.5 }}>{d.quote.exclusions}</Text></View> : null}
        {d.quote.warranty ? <View style={s.section}><Text style={s.label}>Warranty</Text><Text style={{ fontSize: fs - 0.5 }}>{d.quote.warranty}</Text></View> : null}

        {d.invoice ? (
          d.invoice.status === "paid" ? <Text style={[s.section, { fontFamily: "Helvetica-Bold", color: "#15803d", fontSize: fs + 2 }]}>Paid in full. Thank you.</Text> : null
        ) : (
        <View style={[s.section, { flexDirection: "row", gap: 24, marginTop: 24 }]} wrap={false}>
          <View style={{ flex: 1 }}>
            {d.quote.signature?.image
              ? <Image src={d.quote.signature.image} style={{ height: 44, objectFit: "contain", alignSelf: "flex-start" }} />
              : <Text style={{ minHeight: 18, fontFamily: "Helvetica-Oblique", fontSize: 13 }}>{d.quote.signature?.name ?? " "}</Text>}
            <View style={{ borderTop: "1pt solid #0f172a", paddingTop: 3 }}><Text style={s.muted}>{d.quote.signature?.image ? `Customer signature: ${d.quote.signature.name}` : "Customer signature"}</Text></View>
          </View>
          <View style={{ width: 150 }}>
            <Text style={{ minHeight: 18 }}>{d.quote.signature?.at ?? " "}</Text>
            <View style={{ borderTop: "1pt solid #0f172a", paddingTop: 3 }}><Text style={s.muted}>Date</Text></View>
          </View>
        </View>
        )}

        <Text style={{ position: "absolute", bottom: 20, left: 40, right: 40, fontSize: 7.5, color: "#94a3b8", textAlign: "center" }} fixed
          render={({ pageNumber, totalPages }) => `${d.quote.number} · Page ${pageNumber} of ${totalPages}${d.org.showBranding ? " · Made with Quoteasily" : ""}`} />
      </Page>
    </Document>
  );
}
