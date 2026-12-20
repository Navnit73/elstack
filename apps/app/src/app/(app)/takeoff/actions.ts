"use server";
import { redirect } from "next/navigation";
import { getTenant, requireRole } from "@/server/tenant";
import { run } from "@/server/action";
import { takeoffQuoteSchema } from "@/lib/validators";
import { createQuoteFromTakeoff } from "@/server/services/electrical";

/** Build a normal, editable quote from an electrical takeoff and open it in the builder. */
export async function createQuoteFromTakeoffAction(input: unknown) {
  const res = await run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const data = takeoffQuoteSchema.parse(input);
    const quote = await createQuoteFromTakeoff(t, t.org, {
      rows: data.rows,
      wastePct: data.wastePct,
      title: data.title,
      customerId: data.customerId,
    });
    return { id: quote.id };
  });
  if (!res.ok) return res;
  redirect(`/quotes/${res.data.id}`);
}
