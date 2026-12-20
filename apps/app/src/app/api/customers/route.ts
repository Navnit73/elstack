import { NextResponse } from "next/server";
import { getTenant } from "@/server/tenant";
import { customersRepo } from "@/server/repositories/customers";

export async function GET(req: Request) {
  const t = await getTenant();
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const { items } = await customersRepo.list(t, { q: q.slice(0, 100) });
  return NextResponse.json(items.map((c) => ({ id: String(c._id), name: c.name, email: c.email ?? null, phone: c.phone ?? null })));
}
