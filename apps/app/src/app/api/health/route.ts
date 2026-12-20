import mongoose from "mongoose";
import { connectDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Container healthcheck: the app is up and can reach MongoDB. */
export async function GET() {
  try {
    await connectDb();
    await mongoose.connection.db!.admin().ping();
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
