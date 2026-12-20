import { NextResponse } from "next/server";
import { localUploadsEnabled } from "@/lib/env";
import { z } from "zod";
import { auth } from "@/auth";
import { connectDb } from "@/lib/db";
import { rateLimit, RateLimitError } from "@/lib/rate-limit";
import { ALLOWED_TYPES, MAX_UPLOAD_BYTES, newKey, presign, remoteStorage, signUpload as sign } from "@/lib/storage";
import { Membership } from "@/models/Membership";

const body = z.object({ contentType: z.enum(Object.keys(ALLOWED_TYPES) as [string, ...string[]]), size: z.number().int().positive().max(MAX_UPLOAD_BYTES), kind: z.enum(["logo", "photo"]) });

/** Returns where the browser should PUT the file and the URL to store afterwards. */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Use a JPG, PNG or WebP image under 8 MB." }, { status: 400 });
  try {
    await rateLimit(`upload:${session.user.id}`, 30, 60);
  } catch (e) {
    if (e instanceof RateLimitError) return NextResponse.json({ error: e.message }, { status: 429 });
    throw e;
  }
  await connectDb();
  const m = await Membership.findOne({ userId: session.user.id }).lean();
  const owner = m ? String(m.organizationId) : `u-${session.user.id}`; // before onboarding there's no org yet
  const key = newKey(owner, parsed.data.kind, parsed.data.contentType);

  if (remoteStorage) return NextResponse.json(await presign(key, parsed.data.contentType, parsed.data.size));
  if (!localUploadsEnabled()) return NextResponse.json({ error: "Storage not configured" }, { status: 500 });
  const exp = Date.now() + 5 * 60_000;
  return NextResponse.json({ uploadUrl: `/api/upload/local?key=${encodeURIComponent(key)}&exp=${exp}&sig=${sign(key, exp)}`, publicUrl: `/uploads/${key}` });
}
