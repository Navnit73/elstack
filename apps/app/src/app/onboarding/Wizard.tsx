"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useUpload } from "@/hooks/useUpload";
import { completeOnboarding } from "./actions";
import { cn } from "@/lib/utils";

const CURRENCIES = [["USD", "US dollar"], ["CAD", "Canadian dollar"], ["GBP", "British pound"], ["AUD", "Australian dollar"], ["EUR", "Euro"], ["INR", "Indian rupee"]];
const ELECTRICAL = ["electrical"];

export function Wizard() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [logoUrl, setLogoUrl] = useState<string>();
  const [currency, setCurrency] = useState("USD");
  const [tax, setTax] = useState("0");
  const [terms, setTerms] = useState("");
  const [pending, start] = useTransition();
  const { upload, uploading } = useUpload("logo");

  const steps = ["Business", "Quote defaults"];
  const canNext = name.trim().length > 0;

  function finish() {
    const taxRateBps = Math.round(Number(tax || 0) * 100);
    if (!Number.isFinite(taxRateBps) || taxRateBps < 0 || taxRateBps > 10000) return toast.error("Tax rate must be between 0 and 100%");
    start(async () => {
      const res = await completeOnboarding({ businessName: name, trades: ELECTRICAL, logoUrl, currency, taxRateBps, terms });
      if (res && !res.ok) toast.error(res.error);
    });
  }

  return (
    <div className="mt-8">
      <ol className="mb-6 flex gap-2" aria-label="Progress">
        {steps.map((s, i) => (
          <li key={s} className={cn("h-1.5 flex-1 rounded-full", i <= step ? "bg-primary" : "bg-border")}><span className="sr-only">{s}</span></li>
        ))}
      </ol>

      {step === 0 && (
        <section className="space-y-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Set up your electrical business</h1>
            <p className="mt-1 text-muted-foreground">This name appears on every quote you send. We&rsquo;ll load an electrical price book, takeoff materials and circuit assemblies for you.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="biz">Business name</Label>
            <Input id="biz" value={name} onChange={(e) => setName(e.target.value)} placeholder="Hartley Electric" autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label>Logo (optional)</Label>
            <label className="flex h-24 cursor-pointer items-center justify-center gap-3 rounded-xl border border-dashed bg-card text-sm text-muted-foreground hover:border-primary">
              {logoUrl ? <img src={logoUrl} alt="Logo preview" className="max-h-16 max-w-40 object-contain" /> : <><ImagePlus className="size-5" /> {uploading ? "Uploading…" : "Upload PNG or JPG"}</>}
              <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) try { setLogoUrl(await upload(f)); } catch (err) { toast.error((err as Error).message); }
              }} />
            </label>
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="space-y-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Quote defaults</h1>
            <p className="mt-1 text-muted-foreground">Used on every new electrical quote. Change any of them per quote.</p>
          </div>
          <div className="rounded-xl border border-primary/30 bg-primary-soft p-4 text-sm">
            <p className="font-medium">Your starter library is electrical only.</p>
            <p className="mt-1 text-muted-foreground">It includes devices, boxes, wire, conduit, breakers, fittings and labor, plus receptacle, lighting, dedicated and EV charger assemblies. Edit any price in the price book.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cur">Currency</Label>
              <select id="cur" value={currency} onChange={(e) => setCurrency(e.target.value)} className="h-11 w-full rounded-lg border bg-card px-3">
                {CURRENCIES.map(([c, l]) => <option key={c} value={c}>{c} · {l}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tax">Sales tax %</Label>
              <Input id="tax" inputMode="decimal" value={tax} onChange={(e) => setTax(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="terms">Terms (optional)</Label>
            <Textarea id="terms" rows={4} value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="Leave blank to use our standard electrical terms." />
          </div>
        </section>
      )}

      <div className="mt-8 flex gap-3">
        {step > 0 && <Button variant="outline" onClick={() => setStep(step - 1)} className="flex-1">Back</Button>}
        {step < 1 ? (
          <Button onClick={() => setStep(step + 1)} disabled={!canNext} className="flex-1">Continue</Button>
        ) : (
          <Button variant="accent" onClick={finish} pending={pending} className="flex-1">Create my first quote</Button>
        )}
      </div>
    </div>
  );
}
