"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTransition } from "react";
import { toast } from "sonner";
import { customerSchema } from "@/lib/validators";
import { saveCustomerAction } from "@/app/(app)/customers/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { z } from "zod";

type Values = z.input<typeof customerSchema>;
type Saved = { id: string; name: string; email: string | null };

export function CustomerForm({ id, defaults, onSaved, submitLabel = "Save customer" }: { id?: string; defaults?: Partial<Values>; onSaved?: (c: Saved) => void; submitLabel?: string }) {
  const [pending, start] = useTransition();
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({ resolver: zodResolver(customerSchema), defaultValues: defaults ?? { name: "" } });
  const submit = handleSubmit((values) =>
    start(async () => {
      const res = await saveCustomerAction(id ?? null, values);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Customer saved");
      onSaved?.(res.data);
    }),
  );
  const field = (name: keyof Values | `address.${"line1" | "city" | "region" | "postalCode"}`, label: string, props: React.ComponentProps<"input"> = {}) => {
    const err = name.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], errors) as { message?: string } | undefined;
    return (
      <div className="space-y-1.5">
        <Label htmlFor={`c-${name}`}>{label}</Label>
        <Input id={`c-${name}`} {...register(name as never)} aria-invalid={!!err} {...props} />
        {err?.message && <p className="text-sm text-destructive">{err.message}</p>}
      </div>
    );
  };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {field("name", "Name", { autoComplete: "name" })}
      <div className="grid gap-4 sm:grid-cols-2">
        {field("phone", "Phone", { type: "tel", inputMode: "tel", autoComplete: "tel" })}
        {field("email", "Email", { type: "email", inputMode: "email", autoComplete: "email" })}
      </div>
      {field("company", "Company (optional)")}
      {field("address.line1", "Street address")}
      <div className="grid grid-cols-3 gap-3">
        {field("address.city", "City")}
        {field("address.region", "State")}
        {field("address.postalCode", "ZIP", { inputMode: "numeric" })}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="c-notes">Notes (private)</Label>
        <Textarea id="c-notes" rows={3} {...register("notes")} />
      </div>
      <Button type="submit" className="w-full sm:w-auto" pending={pending}>{submitLabel}</Button>
    </form>
  );
}
