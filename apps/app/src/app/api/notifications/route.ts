import { NextResponse } from "next/server";
import { getTenant } from "@/server/tenant";
import { listNotifications } from "@/server/services/notifications";

export const dynamic = "force-dynamic";

export async function GET() {
  const t = await getTenant();
  return NextResponse.json(await listNotifications(t));
}
