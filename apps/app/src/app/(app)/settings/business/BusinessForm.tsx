"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useUpload } from "@/hooks/useUpload";
import { saveBusinessAction } from "../actions";

type V = {
  name: string; logoUrl: string; brandColor: string; pdfLayout: "classic" | "modern" | "compact"; phone: string; email: string; website: string; licenseNumber: string; taxId: string;
  address: { line1: string; city: string; region: string; postalCode: string }; currency: string; defaultTaxRateBps: number; defaultMarkupBps: number; defaultDepositBps: number; defaultValidDays: number; defaultTerms: string; followUpsEnabled: boolean;
  financeChargeEnabled: boolean; financeChargeBps: number; financeChargeGraceDays: number; financeChargeCaption: string;
};

export function BusinessForm({ initial, canEdit, canFollowUps }: { initial: V; canEdit: boolean; canFollowUps: boolean }) {
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  const { upload, uploading } = useUpload("logo");
  const router = useRouter();
  const set = <K extends keyof V>(k: K, val: V[K]) => setV({ ...v, [k]: val });
  const pct = (k: "defaultTaxRateBps" | "defaultMarkupBps" | "defaultDepositBps", label: string) => (
    <div className="space-y-1.5"><Label htmlFor={k}>{label}</Label><Input id={k} inputMode="decimal" className="tabular text-right" defaultValue={v[k] / 100} onBlur={(e) => { const b = Math.round(Number(e.target.value || 0) * 100); if (Number.isFinite(b) && b >= 0) set(k, b); }} /></div>
  );
  const text = (k: "name" | "phone" | "email" | "website" | "licenseNumber" | "taxId", label: string, props: React.ComponentProps<"input"> = {}) => (
    <div className="space-y-1.5"><Label htmlFor={k}>{label}</Label><Input id={k} value={v[k]} onChange={(e) => set(k, e.target.value)} {...props} /></div>
  );
  const save = () => start(async () => {
    const res = await saveBusinessAction(v);
    if (!res.ok) return void toast.error(res.error);
    toast.success("Settings saved");
    router.refresh();
  });

  return (
    <fieldset disabled={!canEdit} className="space-y-6">
      {!canEdit && <p className="rounded-lg bg-muted px-3 py-2 text-sm">Only owners and admins can change business settings.</p>}
      <section className="space-y-4 rounded-xl border bg-card p-4 md:p-6">
        <h2 className="font-medium">Business</h2>
        {text("name", "Business name")}
        <div className="grid gap-4 sm:grid-cols-2">{text("phone", "Phone", { type: "tel" })}{text("email", "Email (customers reply here)", { type: "email" })}</div>
        <div className="grid gap-4 sm:grid-cols-2">{text("website", "Website")}{text("licenseNumber", "License number")}</div>
        <div className="space-y-1.5"><Label htmlFor="addr">Address</Label><Input id="addr" value={v.address.line1} onChange={(e) => set("address", { ...v.address, line1: e.target.value })} placeholder="Street" /></div>
        <div className="grid grid-cols-3 gap-2">
          <Input aria-label="City" placeholder="City" value={v.address.city} onChange={(e) => set("address", { ...v.address, city: e.target.value })} />
          <Input aria-label="State" placeholder="State" value={v.address.region} onChange={(e) => set("address", { ...v.address, region: e.target.value })} />
          <Input aria-label="ZIP" placeholder="ZIP" value={v.address.postalCode} onChange={(e) => set("address", { ...v.address, postalCode: e.target.value })} />
        </div>
      </section>

      <section className="space-y-4 rounded-xl border bg-card p-4 md:p-6">
        <h2 className="font-medium">Branding</h2>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex h-20 w-44 cursor-pointer items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground hover:border-primary">
            {v.logoUrl ? <img src={v.logoUrl} alt="Logo" className="max-h-14 max-w-36 object-contain" /> : <span className="flex items-center gap-2"><ImagePlus className="size-4" /> {uploading ? "Uploading…" : "Upload logo"}</span>}
            <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) try { set("logoUrl", await upload(f)); } catch (err) { toast.error((err as Error).message); } }} />
          </label>
          {v.logoUrl && <Button variant="ghost" onClick={() => set("logoUrl", "")}>Remove logo</Button>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="color">Brand color</Label>
            <div className="flex gap-2"><input type="color" aria-label="Pick brand color" value={v.brandColor} onChange={(e) => set("brandColor", e.target.value)} className="h-11 w-14 rounded-lg border bg-card p-1" /><Input id="color" value={v.brandColor} onChange={(e) => set("brandColor", e.target.value)} /></div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pdf">Default PDF layout</Label>
            <select id="pdf" value={v.pdfLayout} onChange={(e) => set("pdfLayout", e.target.value as V["pdfLayout"])} className="h-11 w-full rounded-lg border bg-card px-3"><option value="classic">Classic</option><option value="modern">Modern</option><option value="compact">Compact</option></select>
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-xl border bg-card p-4 md:p-6">
        <h2 className="font-medium">Quote defaults</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {pct("defaultTaxRateBps", "Tax %")}{pct("defaultMarkupBps", "Markup %")}{pct("defaultDepositBps", "Deposit %")}
          <div className="space-y-1.5"><Label htmlFor="valid">Valid (days)</Label><Input id="valid" inputMode="numeric" className="text-right" value={v.defaultValidDays} onChange={(e) => set("defaultValidDays", Math.max(1, Math.min(365, Number(e.target.value) || 30)))} /></div>
        </div>
        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border p-4">
          <span>
            <span className="block text-sm font-medium">Automatic follow-ups</span>
            <span className="block text-sm text-muted-foreground">If a customer hasn&rsquo;t accepted or declined, email them a reminder 3 and 7 days after you send the quote. Replies come to your email.</span>
            {!canFollowUps && <span className="mt-1 block text-sm font-medium">Comes with Pro. They won&rsquo;t send on the Free plan.</span>}
          </span>
          <Switch checked={v.followUpsEnabled} onCheckedChange={(c) => set("followUpsEnabled", c)} aria-label="Automatic follow-ups" />
        </label>
        <div className="space-y-1.5"><Label htmlFor="terms">Default terms</Label><Textarea id="terms" rows={5} value={v.defaultTerms} onChange={(e) => set("defaultTerms", e.target.value)} /></div>
      </section>

      <section className="space-y-4 rounded-xl border bg-card p-4 md:p-6">
        <div>
          <h2 className="font-medium">Receivables & statements</h2>
          <p className="mt-1 text-sm text-muted-foreground">Statements list unpaid invoices and show a finance charge for balances past the grace period. Payments are still recorded on each invoice.</p>
        </div>
        <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border p-4">
          <span>
            <span className="block text-sm font-medium">Show finance charges on statements</span>
            <span className="block text-sm text-muted-foreground">Calculated per invoice from the balance past due after the grace period. Turn off if you only want a plain statement.</span>
          </span>
          <Switch checked={v.financeChargeEnabled} onCheckedChange={(c) => set("financeChargeEnabled", c)} aria-label="Show finance charges on statements" />
        </label>
        {v.financeChargeEnabled && (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="fc-rate">Monthly charge %</Label>
              <Input id="fc-rate" inputMode="decimal" className="tabular text-right" defaultValue={v.financeChargeBps / 100} key={`fc${v.financeChargeBps}`}
                onBlur={(e) => { const b = Math.round(Number(e.target.value || 0) * 100); if (Number.isFinite(b) && b >= 0 && b <= 10000) set("financeChargeBps", b); }} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fc-grace">Grace period (days)</Label>
              <Input id="fc-grace" inputMode="numeric" className="tabular text-right" defaultValue={v.financeChargeGraceDays} key={`fg${v.financeChargeGraceDays}`}
                onBlur={(e) => set("financeChargeGraceDays", Math.max(0, Math.min(365, Number(e.target.value) || 0)))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fc-caption">Charge label</Label>
              <Input id="fc-caption" value={v.financeChargeCaption} onChange={(e) => set("financeChargeCaption", e.target.value)} maxLength={200} />
            </div>
          </div>
        )}
      </section>
      {canEdit && <Button onClick={save} pending={pending} className="w-full sm:w-auto">Save settings</Button>}
    </fieldset>
  );
}
