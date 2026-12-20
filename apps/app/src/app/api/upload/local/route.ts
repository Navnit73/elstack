// Local-disk stand-in for a presigned bucket URL. Writes into UPLOAD_DIR (VPS volume) or public/uploads (dev).
import { NextResponse } from "next/server";
import { localUploadsEnabled, uploadDir } from "@/lib/env";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { MAX_UPLOAD_BYTES, signUpload as sign } from "@/lib/storage";

export async function PUT(req: Request) {
  if (!localUploadsEnabled()) return new NextResponse(null, { status: 404 });
  const url = new URL(req.url);
  const key = url.searchParams.get("key") ?? "", exp = Number(url.searchParams.get("exp")), sig = url.searchParams.get("sig") ?? "";
  const expected = sign(key, exp);
  if (!/^[\w-]+\/(logo|photo)\/[\w-]+\.(jpg|png|webp|heic)$/.test(key) || exp < Date.now() || sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return NextResponse.json({ error: "Invalid upload URL" }, { status: 403 });
  }
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "Too large" }, { status: 413 });
  const file = path.join(uploadDir(), key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, buf);
  return new NextResponse(null, { status: 200 });
}
